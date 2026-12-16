import { createAdminClient } from "./supabase-admin";
import type { PaystackCharge } from "./paystack";
export async function fulfillSetupCharge(charge: PaystackCharge) {
  if (charge.status !== "success" || !charge.reference.startsWith("OXS-"))
    throw new Error("setup_payment_not_successful");
  const { error } = await createAdminClient().rpc("fulfill_ai_setup_payment", {
    p_reference: charge.reference,
    p_transaction_id: String(charge.id),
    p_amount: charge.amount,
    p_currency: charge.currency.toUpperCase(),
  });
  if (error) throw new Error("setup_payment_verification_failed");
}
