import {createAdminClient} from "./supabase-admin";
import type {BillingSessionPayload} from "./billing-session";
// Keep this wire type local: the payment service deploys independently.
type Quote={original_cents:number;amount_cents:number;currency:"KES";promotion_id:string|null;promotion_name:string|null;percent_off:number};
export async function assertCheckoutAccount(session:BillingSessionPayload){
 const admin=createAdminClient();if(!session.authSessionId)throw new Error("billing_session_expired");
 const live=await admin.rpc("client_session_valid",{p_user:session.userId,p_session:session.authSessionId});
 if(live.error||live.data!==true)throw new Error("checkout_account_unavailable");
 const access=await admin.from("client_access_controls").select("password_reset_required").eq("user_id",session.userId).maybeSingle();
 if(access.error||access.data?.password_reset_required)throw new Error("checkout_account_unavailable");
 return admin;
}
export async function checkoutQuote(session:BillingSessionPayload,scope:"store"|"billing",target:string){
 const admin=await assertCheckoutAccount(session);
 const {data,error}=await admin.rpc("commerce_quote",{p_user:session.userId,p_scope:scope,p_target:target});
 if(error||!data||data.currency!=="KES"||!Number.isSafeInteger(data.amount_cents)||data.amount_cents<300)throw new Error("plan_unavailable");
 if(session.quoteAmountCents!==data.amount_cents)throw new Error("checkout_price_changed");
 return data as Quote;
}
