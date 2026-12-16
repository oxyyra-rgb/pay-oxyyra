import { createAdminClient } from "./supabase-admin";
import type { BillingPlan } from "./plans";
import {
  paystackEnvironment,
  type PaystackCharge,
} from "./paystack";

type CheckoutSession = {
  reference: string;
  organization_id: string;
  user_id: string | null;
  product_key: string;
  plan_id: string;
  amount_cents: number;
  currency: string;
  status: string;
};

function periodEnd(start: Date, plan: BillingPlan) {
  const end = new Date(start);
  if (plan.billing_interval === "monthly") {
    end.setUTCMonth(end.getUTCMonth() + 1);
  } else {
    end.setTime(end.getTime() + plan.access_period_hours * 60 * 60 * 1000);
  }
  return end;
}

function paystackPlanColumn() {
  return paystackEnvironment() === "live"
    ? "paystack_live_plan_code"
    : "paystack_test_plan_code";
}

async function findRecurringContext(charge: PaystackCharge) {
  const subscriptionCode = charge.subscription?.subscription_code;
  const admin = createAdminClient();
  if (subscriptionCode) {
    const { data: subscription } = await admin
      .from("organization_subscriptions")
      .select("organization_id,plan_id")
      .eq("provider_subscription_id", subscriptionCode)
      .maybeSingle();
    if (subscription) {
      const { data: plan } = await admin
        .from("subscription_plans")
        .select(
          "id,product_key,name,price_cents,currency,billing_interval,access_period_hours,monthly_action_limit,included_seats,device_limit_per_user,features,capabilities,paystack_test_plan_code,paystack_live_plan_code",
        )
        .eq("id", subscription.plan_id)
        .maybeSingle();
      if (plan) {
        return {
          session: {
            reference: charge.reference,
            organization_id: subscription.organization_id,
            user_id: null,
            product_key: plan.product_key,
            plan_id: plan.id,
            amount_cents: plan.price_cents,
            currency: plan.currency,
            status: "initialized",
          },
          plan: plan as BillingPlan,
        };
      }
    }
  }

  const customerCode = charge.customer?.customer_code;
  const planCode =
    charge.plan?.plan_code ?? charge.subscription?.plan?.plan_code;
  if (!customerCode || !planCode) return null;

  const { data: plan } = await admin
    .from("subscription_plans")
    .select(
      "id,product_key,name,price_cents,currency,billing_interval,access_period_hours,monthly_action_limit,included_seats,device_limit_per_user,features,capabilities,paystack_test_plan_code,paystack_live_plan_code",
    )
    .eq(paystackPlanColumn(), planCode)
    .maybeSingle();
  if (!plan) return null;

  const { data: subscription } = await admin
    .from("organization_subscriptions")
    .select("organization_id")
    .eq("provider_customer_id", customerCode)
    .eq("plan_id", plan.id)
    .maybeSingle();
  if (!subscription) return null;

  return {
    session: {
      reference: charge.reference,
      organization_id: subscription.organization_id,
      user_id: null,
      product_key: plan.product_key,
      plan_id: plan.id,
      amount_cents: plan.price_cents,
      currency: plan.currency,
      status: "initialized",
    },
    plan: plan as BillingPlan,
  };
}

export async function fulfillSuccessfulCharge(charge: PaystackCharge) {
  if (charge.status !== "success") throw new Error("payment_not_successful");

  const admin = createAdminClient();
  const { data: checkout } = await admin
    .from("payment_checkout_sessions")
    .select(
      "reference,organization_id,user_id,product_key,plan_id,amount_cents,currency,status",
    )
    .eq("reference", charge.reference)
    .maybeSingle();

  let session = checkout as CheckoutSession | null;
  let plan: BillingPlan | null = null;
  if (session) {
    const { data: planRow } = await admin
      .from("subscription_plans")
      .select(
        "id,product_key,name,price_cents,currency,billing_interval,access_period_hours,monthly_action_limit,included_seats,device_limit_per_user,features,capabilities,paystack_test_plan_code,paystack_live_plan_code",
      )
      .eq("id", session.plan_id)
      .maybeSingle();
    plan = planRow as BillingPlan | null;
  } else {
    const recurring = await findRecurringContext(charge);
    session = recurring?.session as CheckoutSession | null;
    plan = recurring?.plan ?? null;
  }

  if (!session || !plan) throw new Error("payment_session_not_found");
  if (
    charge.amount !== session.amount_cents ||
    charge.currency.toUpperCase() !== session.currency.toUpperCase()
  ) {
    throw new Error("payment_amount_mismatch");
  }

  const paidAt = new Date(charge.paid_at ?? Date.now());
  if (Number.isNaN(paidAt.getTime())) throw new Error("payment_date_invalid");
  const customerCode = charge.customer?.customer_code ?? null;

  const { data: current } = await admin
    .from("organization_subscriptions")
    .select("provider_subscription_id")
    .eq("organization_id", session.organization_id)
    .maybeSingle();
  const { error: subscriptionError } = await admin
    .from("organization_subscriptions")
    .upsert(
      {
        organization_id: session.organization_id,
        plan_id: session.plan_id,
        status: "active",
        billing_provider: "paystack",
        provider_customer_id: customerCode,
        provider_subscription_id: current?.provider_subscription_id ?? null,
        current_period_start: paidAt.toISOString(),
        current_period_end: periodEnd(paidAt, plan).toISOString(),
        cancel_at_period_end: plan.billing_interval === "day",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id" },
    );
  if (subscriptionError) throw new Error("subscription_activation_failed");

  if (checkout) {
    await admin
      .from("payment_checkout_sessions")
      .update({
        status: "paid",
        paid_at: paidAt.toISOString(),
      })
      .eq("reference", charge.reference);
  }

  const { error: transactionError } = await admin
    .from("payment_transactions")
    .insert({
      reference: charge.reference,
      organization_id: session.organization_id,
      user_id: session.user_id,
      product_key: session.product_key,
      plan_id: session.plan_id,
      provider: "paystack",
      provider_transaction_id: String(charge.id),
      provider_customer_id: customerCode,
      amount_cents: charge.amount,
      currency: charge.currency.toUpperCase(),
      status: "success",
      paid_at: paidAt.toISOString(),
      metadata: {
        billing_interval: plan.billing_interval,
      },
    });
  if (transactionError) {
    if (transactionError.code === "23505") return { alreadyProcessed: true };
    throw new Error("payment_record_failed");
  }

  return { alreadyProcessed: false };
}

async function findProviderSubscription(
  customerCode: string | undefined,
  planCode: string | undefined,
  subscriptionCode?: string,
) {
  const admin = createAdminClient();
  if (subscriptionCode) {
    const { data: subscription } = await admin
      .from("organization_subscriptions")
      .select("organization_id")
      .eq("provider_subscription_id", subscriptionCode)
      .maybeSingle();
    if (subscription) return subscription;
  }
  if (!customerCode || !planCode) return null;
  const { data: plan } = await admin
    .from("subscription_plans")
    .select("id")
    .eq(paystackPlanColumn(), planCode)
    .maybeSingle();
  if (!plan) return null;
  const { data: subscription } = await admin
    .from("organization_subscriptions")
    .select("organization_id")
    .eq("provider_customer_id", customerCode)
    .eq("plan_id", plan.id)
    .maybeSingle();
  return subscription;
}

export async function recordPaystackSubscription(payload: {
  subscription_code?: string;
  customer?: { customer_code?: string };
  plan?: { plan_code?: string };
}) {
  const subscription = await findProviderSubscription(
    payload.customer?.customer_code,
    payload.plan?.plan_code,
  );
  if (!subscription || !payload.subscription_code) return;
  await createAdminClient()
    .from("organization_subscriptions")
    .update({ provider_subscription_id: payload.subscription_code })
    .eq("organization_id", subscription.organization_id);
}

export async function markPaystackSubscription(
  status: "past_due" | "canceled",
  payload: {
    customer?: { customer_code?: string };
    plan?: { plan_code?: string };
    subscription?: {
      subscription_code?: string;
      plan?: { plan_code?: string };
    };
    subscription_code?: string;
  },
) {
  const subscription = await findProviderSubscription(
    payload.customer?.customer_code,
    payload.plan?.plan_code ?? payload.subscription?.plan?.plan_code,
    payload.subscription_code ?? payload.subscription?.subscription_code,
  );
  if (!subscription) return;
  await createAdminClient()
    .from("organization_subscriptions")
    .update({ status })
    .eq("organization_id", subscription.organization_id);
}
