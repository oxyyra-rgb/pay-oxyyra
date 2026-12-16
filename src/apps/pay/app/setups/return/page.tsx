import { redirect } from "next/navigation";
import { verifyPaystackTransaction } from "../../../lib/paystack";
import { fulfillSetupCharge } from "../../../lib/setup-fulfillment";
export default async function SetupReturn({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const params = await searchParams;
  const reference = params.reference ?? params.trxref ?? "";
  let status = "failed";
  if (/^OXS-[a-f0-9]{32}$/.test(reference)) {
    try {
      const charge = await verifyPaystackTransaction(reference);
      if (charge.status === "success") {
        await fulfillSetupCharge(charge);
        status = "verified";
      } else if (
        ["pending", "ongoing", "processing", "queued"].includes(charge.status)
      )
        status = "pending";
    } catch {
      status = "pending";
    }
  }
  const destination = new URL(
    "/download/ai-setups",
    process.env.NEXT_PUBLIC_OXYYRA_CHAT_URL ?? "https://chat.oxyyra.com",
  );
  destination.searchParams.set("payment", status);
  if(status==="verified")destination.searchParams.set("receipt",reference);
  redirect(destination.toString());
}
