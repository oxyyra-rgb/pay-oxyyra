import { createAdminClient } from "./supabase-admin";

export type BillingPlan = {
  id: string;
  product_key: string;
  name: string;
  price_cents: number;
  currency: "USD" | "KES";
  billing_interval: "day" | "monthly";
  access_period_hours: number;
  monthly_action_limit: number;
  included_seats: number;
  device_limit_per_user: number;
  features: string[];
  capabilities: Record<string, boolean | number | string>;
  paystack_test_plan_code: string | null;
  paystack_live_plan_code: string | null;
};

export function formatPlanPrice(plan: BillingPlan) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: plan.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(plan.price_cents / 100);
}

export async function getBillingPlan(id: string, productKey: string, currency?: "USD" | "KES") {
  const admin = createAdminClient();
  const { data: plan, error } = await admin.from("subscription_plans")
    .select("id,product_key,name,price_cents,currency,billing_interval,access_period_hours,monthly_action_limit,included_seats,device_limit_per_user,features,capabilities")
    .eq("id", id).eq("product_key", productKey).eq("is_public", true).maybeSingle();
  if (error || !plan) return null;
  const { data: price, error: priceError } = await admin.from("subscription_plan_prices")
    .select("price_cents,currency,paystack_live_plan_code,paystack_test_plan_code")
    .eq("plan_id", id).eq("currency", currency ?? plan.currency).maybeSingle();
  if (priceError || !price) return null;
  return { ...plan, ...price } as BillingPlan;
}

export function planPeriodLabel(plan: BillingPlan) {
  return plan.billing_interval === "day" ? "24 hours" : "month";
}
