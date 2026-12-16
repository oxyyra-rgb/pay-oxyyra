import { BadgeCheck, Clock3, XCircle } from "lucide-react";
import { fulfillSuccessfulCharge } from "../../../lib/subscription-payments";
import { verifyPaystackTransaction } from "../../../lib/paystack";

type ReturnPageProps = {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
};

const chatUrl =
  process.env.NEXT_PUBLIC_OXYYRA_CHAT_URL ?? "https://chat.oxyyra.com";

export default async function PaymentReturnPage({
  searchParams,
}: ReturnPageProps) {
  const params = await searchParams;
  const reference = params.reference ?? params.trxref ?? "";
  let status: "success" | "pending" | "failed" = "pending";

  if (reference) {
    try {
      const charge = await verifyPaystackTransaction(reference);
      if (charge.status === "success") {
        await fulfillSuccessfulCharge(charge);
        status = "success";
      } else if (["pending", "ongoing", "processing", "queued"].includes(charge.status)) {
        status = "pending";
      } else {
        status = "failed";
      }
    } catch {
      status = "pending";
    }
  } else {
    status = "failed";
  }

  const content = {
    success: {
      icon: <BadgeCheck size={29} />,
      eyebrow: "PAYMENT VERIFIED",
      title: "Your plan is ready.",
      copy: "Oxyyra Chat has received your access. Return to Billing to see the new period and usage limit.",
      action: "Return to Oxyyra Chat",
    },
    pending: {
      icon: <Clock3 size={29} />,
      eyebrow: "VERIFYING PAYMENT",
      title: "We’re checking it.",
      copy: "Paystack confirmation may still be on the way. Your plan will activate automatically after verification.",
      action: "Check Oxyyra Billing",
    },
    failed: {
      icon: <XCircle size={29} />,
      eyebrow: "PAYMENT NOT COMPLETED",
      title: "Nothing was activated.",
      copy: "Return to Billing and try again. Oxyyra never grants or charges a plan from an unverified checkout.",
      action: "Return to Billing",
    },
  }[status];

  return (
    <main className="checkout-page">
      <section className={`checkout-state-card ${status}`}>
        <span className="return-icon">{content.icon}</span>
        <span>{content.eyebrow}</span>
        <h1>{content.title}</h1>
        <p>{content.copy}</p>
        {reference && <code>{reference}</code>}
        <a href={`${chatUrl}/billing`}>{content.action}</a>
        {status === "success" && <a href={`${chatUrl}/billing/receipts/${encodeURIComponent(reference)}`}>View your receipt</a>}
      </section>
    </main>
  );
}
