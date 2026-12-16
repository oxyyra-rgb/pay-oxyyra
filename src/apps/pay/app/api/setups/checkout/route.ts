import { verifyBillingSession } from "../../../../lib/billing-session";
import { createAdminClient } from "../../../../lib/supabase-admin";
import { initializePaystackTransaction } from "../../../../lib/paystack";
import {checkoutQuote} from "../../../../lib/commerce";
export async function POST(request: Request) {
  if (
    !process.env.PAYSTACK_SECRET_KEY ||
    !(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)
  )
    return Response.json(
      {
        error:
          "Paid setups are not available yet. Paystack is being connected; no payment was taken.",
      },
      { status: 503 },
    );
  try {
    const body = await request.json();
    const secret = process.env.BILLING_SIGNING_SECRET;
    if (
      !secret ||
      typeof body.session !== "string" ||
      body.session.length > 5000
    )
      return Response.json(
        { error: "Invalid checkout session." },
        { status: 400 },
      );
    const session = await verifyBillingSession(body.session, secret);
    if (!session.planId.startsWith("setup:"))
      return Response.json(
        { error: "Invalid setup checkout." },
        { status: 400 },
      );
    const id = session.planId.slice(6),
      admin = createAdminClient();
    const [product, price, owned, account] = await Promise.all([
      admin
        .from("ai_setup_products")
        .select("id,price_cents,currency")
        .eq("id", id)
        .eq("is_available", true)
        .maybeSingle(),
      admin.from("ai_setup_prices").select("price_cents,currency")
        .eq("setup_id", id).eq("currency", "KES").maybeSingle(),
      admin
        .from("ai_setup_purchases")
        .select("setup_id")
        .eq("user_id", session.userId)
        .eq("setup_id", id)
        .maybeSingle(),
      admin.auth.admin.getUserById(session.userId),
    ]);
    if (product.error || price.error || owned.error || account.error)
      throw new Error("lookup_failed");
    if (
      !product.data || product.data.price_cents <= 0 ||
      !price.data ||
      account.data.user?.email?.toLowerCase() !== session.email.toLowerCase()
    )
      return Response.json(
        { error: "This setup or account is unavailable." },
        { status: 403 },
      );
    if (owned.data)
      return Response.json(
        { error: "You already own this setup. Return to the shop." },
        { status: 409 },
      );
    const quote=await checkoutQuote(session,"store",id);
    const reference = `OXS-${crypto.randomUUID().replace(/-/g, "")}`;
    const { error } = await admin
      .from("ai_setup_checkouts")
      .insert({
        reference,
        user_id: session.userId,
        setup_id: id,
        amount_cents: quote.amount_cents,
        promotion_id:quote.promotion_id,
        currency: price.data.currency,
      });
    if (error) throw new Error("checkout_record_failed");
    const initialized = await initializePaystackTransaction({
      email: session.email,
      amount: quote.amount_cents,
      currency: price.data.currency,
      reference,
      callbackUrl: new URL(
        "/setups/return",
        process.env.NEXT_PUBLIC_OXYYRA_PAY_URL ?? "https://pay.oxyyra.com",
      ).toString(),
      metadata: { purpose: "ai-setup", setup_id: id, user_id: session.userId,promotion_id:quote.promotion_id },
    });
    return Response.json({ authorizationUrl: initialized.authorization_url });
  } catch {
    return Response.json(
      { error: "Setup checkout could not be started. Please try again." },
      { status: 400 },
    );
  }
}
