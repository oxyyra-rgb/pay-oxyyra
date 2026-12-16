import { NextResponse } from "next/server";
import { verifyBillingSession } from "../../../../lib/billing-session";
import {
  createPaystackPlan,
  initializePaystackTransaction,
  paystackEnvironment,
} from "../../../../lib/paystack";
import { getBillingPlan, type BillingPlan } from "../../../../lib/plans";
import { createAdminClient } from "../../../../lib/supabase-admin";
import {checkoutQuote} from "../../../../lib/commerce";

async function ensureMonthlyPlanCode(
  admin: ReturnType<typeof createAdminClient>,
  plan: BillingPlan,
) {
  const environment = paystackEnvironment();
  const {data:retained,error:retainedError}=await admin.from("billing_provider_plans").select("plan_code").eq("plan_id",plan.id).eq("currency",plan.currency).eq("amount_cents",plan.price_cents).eq("environment",environment).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(retainedError)throw new Error("monthly_plan_configuration_failed");
  if(retained)return retained.plan_code;
  const column =
    environment === "live"
      ? "paystack_live_plan_code"
      : "paystack_test_plan_code";
  const created = await createPaystackPlan({
    name: `Oxyyra Chat — ${plan.name} (${plan.currency})`,
    amount: plan.price_cents,
    currency: plan.currency,
  });
  const stored=await admin.from("billing_provider_plans").insert({plan_code:created.plan_code,environment,plan_id:plan.id,currency:plan.currency,amount_cents:plan.price_cents});
  if(stored.error)throw new Error("monthly_plan_configuration_failed");
  // Bind only an undiscounted, still-current retail price. Promo plans stay separate.
  await admin.from("subscription_plan_prices").update({[column]:created.plan_code}).eq("plan_id",plan.id).eq("currency",plan.currency).eq("price_cents",plan.price_cents).is(column,null);
  return created.plan_code;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { session?: string; paymentMethod?: string };
    const paymentMethod = body.paymentMethod ?? "card";
    if (paymentMethod !== "card" && paymentMethod !== "mpesa") throw new Error("payment_method_invalid");
    const secret = process.env.BILLING_SIGNING_SECRET;
    if (!secret || typeof body?.session !== "string" || body.session.length > 5000) throw new Error("checkout_session_invalid");
    const session = await verifyBillingSession(body.session, secret);

    const admin = createAdminClient();
    const plan = await getBillingPlan(session.planId, session.productKey, "KES");
    if (!plan) throw new Error("plan_unavailable");
    if (paymentMethod === "mpesa" && (plan.currency !== "KES" || plan.billing_interval !== "monthly")) throw new Error("mpesa_unavailable");
    const [{ data: member }, account] = await Promise.all([
      admin.from("organization_members").select("role").eq("organization_id", session.organizationId)
        .eq("user_id", session.userId).eq("status", "active").maybeSingle(),
      admin.auth.admin.getUserById(session.userId),
    ]);
    if (!member || !["owner", "admin"].includes(member.role) || account.data.user?.email?.toLowerCase() !== session.email.toLowerCase()) throw new Error("checkout_account_unavailable");

    const { data: activeSubscription, error: subscriptionLookupError } = await admin
      .from("organization_subscriptions")
      .select("plan_id,status,current_period_end,provider_subscription_id")
      .eq("organization_id", session.organizationId)
      .maybeSingle();
    if (subscriptionLookupError || !activeSubscription) throw new Error("subscription_lookup_failed");
    if (
      plan.billing_interval === "day" &&
      activeSubscription?.status === "active" &&
      activeSubscription.plan_id !== "trial" &&
      new Date(activeSubscription.current_period_end).getTime() > Date.now()
    ) {
      throw new Error("day_pass_not_available");
    }
    if (activeSubscription?.provider_subscription_id) throw new Error("existing_recurring_subscription");
    if (activeSubscription.status === "active" && activeSubscription.plan_id !== "trial" && new Date(activeSubscription.current_period_end).getTime() > Date.now()) throw new Error("paid_period_active");
    const quote=await checkoutQuote(session,"billing",plan.id);plan.price_cents=quote.amount_cents;
    const planCode = plan.billing_interval === "monthly" && paymentMethod === "card" ? await ensureMonthlyPlanCode(admin, plan) : undefined;

    const reference = `OXY-${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
    const { error: sessionError } = await admin
      .from("payment_checkout_sessions")
      .insert({
        reference,
        organization_id: session.organizationId,
        user_id: session.userId,
        promotion_id:quote.promotion_id,
        provider_plan_code:planCode??null,
        payment_method:paymentMethod,
        product_key: session.productKey,
        plan_id: plan.id,
        amount_cents: plan.price_cents,
        currency: plan.currency,
      });
    if (sessionError) throw new Error("checkout_record_failed");

    const payBaseUrl =
      process.env.NEXT_PUBLIC_OXYYRA_PAY_URL ?? new URL(request.url).origin;
    const initialized = await initializePaystackTransaction({
      email: session.email,
      amount: plan.price_cents,
      currency: plan.currency,
      reference,
      callbackUrl: new URL("/payment/return", payBaseUrl).toString(),
      planCode,
      paymentMethod,
      metadata: {
        product_key: session.productKey,
        plan_id: plan.id,
        organization_id: session.organizationId,
        user_id: session.userId,
      },
    });

    const { error: initializedError } = await admin
      .from("payment_checkout_sessions")
      .update({
        status: "initialized",
        provider_access_code: initialized.access_code,
        provider_authorization_url: initialized.authorization_url,
      })
      .eq("reference", reference);
    if (initializedError) throw new Error("checkout_record_failed");

    return NextResponse.json({ authorizationUrl: initialized.authorization_url });
  } catch (error) {
    const code = error instanceof Error ? error.message : "checkout_failed";
    const messages: Record<string, string> = {
      checkout_session_invalid: "This checkout link is invalid.",
      billing_session_invalid: "This checkout link is invalid.",
      billing_session_expired: "This checkout link has expired. Return to Billing.",
      plan_unavailable: "This plan is currently unavailable.",
      payment_method_invalid: "Choose M-PESA or card.",
      mpesa_unavailable: "M-PESA is available for monthly plans billed in KES.",
      paid_period_active: "Your paid plan is still active. You can pay for another month after it expires.",
      checkout_price_changed:"The price or promotion changed. Return to Billing and review the current price before paying.",
      checkout_account_unavailable: "Sign in again as the workspace owner or administrator.",
      monthly_plan_configuration_failed:
        "This monthly plan could not be prepared in Paystack.",
      day_pass_not_available:
        "The 24-Hour Pass is only available when no paid plan is active.",
      existing_recurring_subscription: "Manage and cancel your existing renewal before starting another subscription. This prevents double billing.",
      paystack_not_configured: "Paystack has not been connected yet.",
    };
    console.error("[Oxyyra Pay checkout]", {
      code: messages[code] ? code : "provider_or_database_checkout_failed",
    });
    return NextResponse.json(
      { error: messages[code] ?? "Oxyyra Pay could not start checkout." },
      { status: code.includes("not_configured") ? 503 : 400 },
    );
  }
}
