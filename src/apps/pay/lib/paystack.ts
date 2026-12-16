import { createHmac, timingSafeEqual } from "node:crypto";

const PAYSTACK_API = "https://api.paystack.co";

function secretKey() {
  const value = process.env.PAYSTACK_SECRET_KEY;
  if (!value) throw new Error("paystack_not_configured");
  return value;
}

export function paystackEnvironment() {
  return secretKey().startsWith("sk_live_") ? "live" : "test";
}

async function paystackRequest<T>(path: string, init?: RequestInit, allowEmptyData=false) {
  const response = await fetch(`${PAYSTACK_API}${path}`, {
    signal:AbortSignal.timeout(15000),
    ...init,
    headers: {
      authorization: `Bearer ${secretKey()}`,
      "content-type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });
  const result = (await response.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: T;
  } | null;
  if (!response.ok || !result?.status || (!result.data && !allowEmptyData)) {
    throw new Error(result?.message || `paystack_http_${response.status}`);
  }
  return result.data as T;
}

export type PaystackInitialization = {
  authorization_url: string;
  access_code: string;
  reference: string;
};

export type PaystackPlan = {
  plan_code: string;
  name: string;
  amount: number;
  interval: string;
  currency: string;
  total_subscriptions?:number;
};
export function getPaystackPlan(code:string){return paystackRequest<PaystackPlan>(`/plan/${encodeURIComponent(code)}`);}
export async function migratePaystackPlan(code:string,amount:number){
 await paystackRequest<void>(`/plan/${encodeURIComponent(code)}`,{method:"PUT",body:JSON.stringify({amount,update_existing_subscriptions:true})},true);
 const verified=await getPaystackPlan(code);
 if(verified.amount!==amount||verified.currency!=="KES"||verified.interval!=="monthly")throw new Error("provider_migration_needs_review");
 return verified;
}

export function createPaystackPlan(payload: {
  name: string;
  amount: number;
  currency: string;
}) {
  return paystackRequest<PaystackPlan>("/plan", {
    method: "POST",
    body: JSON.stringify({
      name: payload.name,
      amount: payload.amount,
      currency: payload.currency,
      interval: "monthly",
      send_invoices: true,
      send_sms: false,
    }),
  });
}

export function initializePaystackTransaction(payload: {
  email: string;
  amount: number;
  currency: string;
  reference: string;
  callbackUrl: string;
  planCode?: string;
  paymentMethod?: "card" | "mpesa";
  metadata: Record<string, unknown>;
}) {
  if (payload.paymentMethod === "mpesa" && (payload.currency !== "KES" || payload.planCode)) throw new Error("mpesa_requires_one_time_kes");
  return paystackRequest<PaystackInitialization>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: payload.email,
      amount: payload.amount,
      currency: payload.currency,
      reference: payload.reference,
      callback_url: payload.callbackUrl,
      plan: payload.planCode,
      // Monthly renewals require a reusable card. One-time purchases retain
      // Paystack's available channels, including M-PESA for KES.
      ...(payload.paymentMethod === "mpesa" ? { channels: ["mobile_money"] } : payload.planCode ? { channels: ["card"] } : {}),
      metadata: payload.metadata,
    }),
  });
}

export function paystackSubscriptionManagementLink(code: string) {
  return paystackRequest<{ link: string }>(`/subscription/${encodeURIComponent(code)}/manage/link`);
}

export type PaystackCharge = {
  id: number | string;
  reference: string;
  amount: number;
  currency: string;
  status: string;
  channel?: string;
  paid_at?: string;
  customer?: {
    customer_code?: string;
    email?: string;
  };
  plan?: {
    plan_code?: string;
  };
  subscription?: {
    subscription_code?: string;
    plan?: {
      plan_code?: string;
    };
  };
};

export function verifyPaystackTransaction(reference: string) {
  return paystackRequest<PaystackCharge>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
  );
}

export function verifyPaystackWebhook(rawBody: string, signature: string | null) {
  if (!signature) return false;
  const expected = createHmac("sha512", secretKey())
    .update(rawBody)
    .digest("hex");
  const received = Buffer.from(signature);
  const valid = Buffer.from(expected);
  return received.length === valid.length && timingSafeEqual(received, valid);
}
