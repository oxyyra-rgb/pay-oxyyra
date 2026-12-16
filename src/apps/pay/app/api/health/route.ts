import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    service: "oxyyra-pay",
    status: "ok",
    paystackConfigured: Boolean(process.env.PAYSTACK_SECRET_KEY),
    databaseConfigured: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        (process.env.SUPABASE_SECRET_KEY ||
          process.env.SUPABASE_SERVICE_ROLE_KEY),
    ),
    signingConfigured: Boolean(process.env.BILLING_SIGNING_SECRET),
  });
}
