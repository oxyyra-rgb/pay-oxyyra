import { createAdminClient } from "./supabase-admin";
import { paystackEnvironment, verifyPaystackTransaction, type PaystackCharge } from "./paystack";

export async function fulfillSuccessfulCharge(charge: PaystackCharge) {
  if (charge.status !== "success") throw new Error("payment_not_successful");
  const admin = createAdminClient();
  const checkout = await admin.from("payment_checkout_sessions").select("payment_method").eq("reference", charge.reference).maybeSingle();
  if (checkout.error) throw new Error("payment_session_lookup_failed");
  if (checkout.data?.payment_method === "mpesa" && (charge.channel !== "mobile_money" || charge.currency !== "KES" || charge.plan?.plan_code || charge.subscription?.plan?.plan_code || charge.subscription?.subscription_code)) throw new Error("payment_method_mismatch");
  const { data, error } = await admin.rpc("fulfill_subscription_payment", {
    p_reference: charge.reference,
    p_transaction_id: String(charge.id ?? ""),
    p_amount: charge.amount,
    p_currency: charge.currency,
    p_paid_at: charge.paid_at ?? null,
    p_customer_code: charge.customer?.customer_code ?? null,
    p_subscription_code: charge.subscription?.subscription_code ?? null,
    p_plan_code: charge.plan?.plan_code ?? charge.subscription?.plan?.plan_code ?? null,
    p_environment: paystackEnvironment(),
  });
  if (error) throw new Error("subscription_payment_verification_failed");
  return data as { alreadyProcessed: boolean };
}

type SubscriptionEvent = {
  subscription_code?: string;
  customer?: { customer_code?: string };
  plan?: { plan_code?: string };
  subscription?: { subscription_code?: string; plan?: { plan_code?: string } };
  transaction?: { reference?: string };
};

async function findSubscription(payload: SubscriptionEvent) {
  const admin = createAdminClient();
  const subscriptionCode = payload.subscription_code ?? payload.subscription?.subscription_code;
  if (subscriptionCode) {
    const { data, error } = await admin.from("organization_subscriptions")
      .select("organization_id,current_period_end").eq("provider_subscription_id", subscriptionCode).maybeSingle();
    if (error) throw new Error("subscription_lookup_failed");
    if (data) return data;
  }
  const customer = payload.customer?.customer_code;
  const planCode = payload.plan?.plan_code ?? payload.subscription?.plan?.plan_code;
  if (!customer || !planCode) return null;
  const { data: price, error: priceError } = await admin.from("billing_provider_plans")
    .select("plan_id,currency").eq("environment",paystackEnvironment()).eq("plan_code", planCode).maybeSingle();
  if (priceError) throw new Error("subscription_price_lookup_failed");
  if (!price) return null;
  const { data, error } = await admin.from("organization_subscriptions")
    .select("organization_id,current_period_end").eq("provider_customer_id", customer)
    .eq("plan_id", price.plan_id).eq("billing_currency", price.currency).eq("provider_plan_code", planCode).maybeSingle();
  if (error) throw new Error("subscription_lookup_failed");
  return data;
}

export async function recordPaystackSubscription(payload: SubscriptionEvent) {
  const subscription = await findSubscription(payload);
  // Paystack may send subscription.create before charge.success. Verify its
  // transaction and activate atomically, so management/renewals aren't lost.
  if (!subscription && payload.transaction?.reference && payload.subscription_code) {
    const charge = await verifyPaystackTransaction(payload.transaction.reference);
    await fulfillSuccessfulCharge({ ...charge,
      subscription: { subscription_code: payload.subscription_code, plan: payload.plan } });
    return;
  }
  if (!subscription || !payload.subscription_code) return;
  const { error } = await createAdminClient().from("organization_subscriptions")
    .update({ provider_subscription_id: payload.subscription_code })
    .eq("organization_id", subscription.organization_id).is("provider_subscription_id", null);
  if (error) throw new Error("subscription_record_failed");
}

export async function markPaystackSubscription(status: "past_due" | "canceled" | "non_renewing", payload: SubscriptionEvent) {
  const subscription = await findSubscription(payload);
  if (!subscription) return;
  const stillPaid = new Date(subscription.current_period_end).getTime() > Date.now();
  const update = status === "past_due"
    ? { ...(stillPaid ? {} : { status: "past_due" }) }
    : { cancel_at_period_end: true, ...(stillPaid ? {} : { status: "canceled" }),
        ...(status === "canceled" ? { provider_subscription_id: null } : {}) };
  const { error } = await createAdminClient().from("organization_subscriptions")
    .update(update).eq("organization_id", subscription.organization_id);
  if (error) throw new Error("subscription_update_failed");
}
