import { ArrowUpRight, CreditCard, LifeBuoy, ReceiptText } from "lucide-react";
import Link from "next/link";

const chatUrl =
  process.env.NEXT_PUBLIC_OXYYRA_CHAT_URL ?? "https://chat.oxyyra.com";

export default function SupportPage() {
  return (
    <main className="support-page">
      <header>
        <Link className="pay-brand" href="/">
          <img src="/oxyyra-mark.svg" alt="" />
          <span><strong>Oxyyra</strong><small>Pay</small></span>
        </Link>
        <Link href="/">Back to Oxyyra Pay</Link>
      </header>
      <section>
        <span className="support-icon"><LifeBuoy size={22} /></span>
        <small>PAYMENT SUPPORT</small>
        <h1>We’ll help you sort it.</h1>
        <p>
          Open Oxyyra Chat support from the account that made the payment. Your
          workspace and billing details will already be available to the team.
        </p>
        <a href={`${chatUrl}/help`}>
          Open Help & Support <ArrowUpRight size={15} />
        </a>
        <div>
          <article><CreditCard size={17} /><span><strong>Payment problem</strong><small>Include the Paystack reference shown after checkout.</small></span></article>
          <article><ReceiptText size={17} /><span><strong>Plan or receipt</strong><small>Tell us the workspace and plan you expected.</small></span></article>
        </div>
      </section>
    </main>
  );
}
