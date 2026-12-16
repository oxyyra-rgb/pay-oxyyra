import {createHash} from "node:crypto";
import {createAdminClient} from "../../../../lib/supabase-admin";
import {getPaystackPlan,migratePaystackPlan,paystackEnvironment} from "../../../../lib/paystack";
export const runtime="nodejs";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request){
 const admin=createAdminClient();let operation:string|null=null;
 try{
  const bearer=request.headers.get("authorization")?.replace(/^Bearer /i,"")??"",pin=request.headers.get("x-oxyyra-admin-session")??"";
  if(!/^[a-f0-9]{64}$/.test(pin))return reply({error:"Admin session locked."},423);
  const {data:{user},error}=await admin.auth.getUser(bearer);if(error||!user?.email_confirmed_at)return reply({error:"Sign in again."},401);
  let authSession="";try{authSession=JSON.parse(Buffer.from(bearer.split('.')[1],'base64url').toString()).session_id;}catch{}
  const hash=createHash("sha256").update(pin).digest("hex"),args={p_user:user.id,p_session:authSession,p_token_hash:hash};
  const live=await admin.rpc("admin_session_check",args);if(live.error||!live.data)return reply({error:"Admin session locked."},423);
  const input=await request.json();const environment=paystackEnvironment();
  if(input.action==="billing_migration_preview"){
   if(typeof input.code!=="string"||input.code.length>100)return reply({error:"Choose a provider plan."},400);
   const retained=await admin.from("billing_provider_plans").select("*").eq("plan_code",input.code).eq("environment",environment).eq("currency","KES").single();if(retained.error)throw new Error("Provider plan unavailable in this environment.");
   const price=await admin.from("subscription_plan_prices").select("price_cents").eq("plan_id",retained.data.plan_id).eq("currency","KES").single();if(price.error)throw new Error("Retail price unavailable.");
   const provider=await getPaystackPlan(input.code);if(provider.currency!=="KES"||provider.interval!=="monthly")throw new Error("Only monthly KES provider plans can be migrated.");
   if(provider.amount===price.data.price_cents)throw new Error("This provider plan already uses the current price.");
   const job=await admin.from("billing_plan_migrations").insert({actor_id:user.id,plan_code:input.code,environment,from_amount:provider.amount,to_amount:price.data.price_cents,currency:"KES"}).select("id").single();if(job.error)throw new Error("Migration preview unavailable.");
   const subscribers=await admin.from("organization_subscriptions").select("organization_id,current_period_end,billing_amount_cents,organizations(name)").eq("provider_plan_code",input.code).not("provider_subscription_id","is",null).limit(1000);
   if(subscribers.error)throw new Error("Subscriber preview unavailable.");
   return reply({id:job.data.id,code:input.code,environment,from_amount:provider.amount,to_amount:price.data.price_cents,total:provider.total_subscriptions??null,subscribers:subscribers.data});
  }
  if(input.action!=="billing_migration_confirm"||input.confirm!=="MIGRATE"||input.notified!==true||typeof input.id!=="string")return reply({error:"Confirm the migration and customer notification first."},400);
  const begun=await admin.rpc("admin_begin_billing_migration",{p_actor:user.id,p_session:authSession,p_token_hash:hash,p_id:input.id});if(begun.error)throw new Error("Preview expired or another migration needs review. Refresh first.");
  const job=begun.data;operation=job.id;if(job.environment!==environment)throw new Error("Payment environment changed. Review required.");
  const [provider,price]=await Promise.all([getPaystackPlan(job.plan_code),admin.from("subscription_plan_prices").select("price_cents").eq("plan_id",(await admin.from("billing_provider_plans").select("plan_id").eq("plan_code",job.plan_code).eq("environment",environment).single()).data?.plan_id).eq("currency","KES").single()]);
  if(provider.amount!==job.from_amount||price.data?.price_cents!==job.to_amount)throw new Error("Prices changed after preview. Review required.");
  const stillLive=await admin.rpc("admin_session_check",args);if(stillLive.error||!stillLive.data)throw new Error("Admin session expired. Review required.");
  // Approve both amounts before the provider update, so in-flight old invoices
  // and new renewal webhooks are accepted during this non-atomic remote step.
  const approved=await admin.from("billing_provider_plan_amounts").upsert({plan_code:job.plan_code,environment,amount_cents:job.to_amount});if(approved.error)throw new Error("Could not prepare renewal verification.");
  await migratePaystackPlan(job.plan_code,job.to_amount);
  const saved=await admin.from("billing_provider_plans").update({amount_cents:job.to_amount}).eq("plan_code",job.plan_code).eq("environment",environment);if(saved.error)throw new Error("Provider updated; local reconciliation required.");
  const finished=await admin.from("billing_plan_migrations").update({state:"completed",finished_at:new Date().toISOString()}).eq("id",job.id);if(finished.error)throw new Error("Provider updated; migration record needs review.");
  await admin.from("admin_audit_events").insert({actor_id:user.id,action:"billing_migration_completed",target:job.plan_code,detail:{migration:job.id,to_amount:job.to_amount}});
  return reply({completed:true});
 }catch{if(operation)await admin.from("billing_plan_migrations").update({state:"needs_review"}).eq("id",operation);return reply({error:operation?"Migration needs review. Do not retry blindly: check the provider plan amount and migration record first.":"Migration preview could not be prepared. Check the selected plan and price."},409);}
}
