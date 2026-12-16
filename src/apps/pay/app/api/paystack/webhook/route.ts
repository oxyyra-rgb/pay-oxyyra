import { NextResponse } from "next/server";
import { fulfillSetupCharge } from "../../../../lib/setup-fulfillment";
import {
  fulfillSuccessfulCharge,
  markPaystackSubscription,
  recordPaystackSubscription,
} from "../../../../lib/subscription-payments";
import {
  type PaystackCharge,
  verifyPaystackWebhook,
} from "../../../../lib/paystack";

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (
    !verifyPaystackWebhook(
      rawBody,
      request.headers.get("x-paystack-signature"),
    )
  ) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }

  try {
  const payload = JSON.parse(rawBody) as {
    event?: string;
    data?: PaystackCharge & {
      subscription_code?: string;
      transaction?: { reference?: string };
      customer?: { customer_code?: string };
      plan?: { plan_code?: string };
      subscription?: {
        subscription_code?: string;
        plan?: { plan_code?: string };
      };
    };
  };
    if (payload.event === "charge.success" && payload.data) {
      if (payload.data.reference?.startsWith("OXS-")) await fulfillSetupCharge(payload.data);
      else await fulfillSuccessfulCharge(payload.data);
    } else if (payload.event === "subscription.create" && payload.data) {
      await recordPaystackSubscription(payload.data);
    } else if (payload.event === "invoice.payment_failed" && payload.data) {
      await markPaystackSubscription("past_due", payload.data);
    } else if (payload.event === "subscription.disable" && payload.data) {
      await markPaystackSubscription("canceled", payload.data);
    } else if (payload.event === "subscription.not_renew" && payload.data) {
      await markPaystackSubscription("non_renewing", payload.data);
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[Oxyyra Pay webhook]", {
      error: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
}
