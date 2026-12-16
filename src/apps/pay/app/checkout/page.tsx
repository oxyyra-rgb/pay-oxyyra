import { verifyBillingSession } from "../../lib/billing-session";
import {
  ArrowLeft,
  LockKeyhole,
} from "lucide-react";
import Link from "next/link";
import CheckoutButton from "./checkout-button";
import {checkoutQuote} from "../../lib/commerce";
import { formatPlanPrice, getBillingPlan, type BillingPlan } from "../../lib/plans";

type CheckoutPageProps = {
  searchParams: Promise<{ session?: string }>;
};

const chatUrl =
  process.env.NEXT_PUBLIC_OXYYRA_CHAT_URL ?? "https://chat.oxyyra.com";

function CheckoutHeader() {
  return <header className="checkout-header"><div className="checkout-header-inner">
    <Link className="pay-brand" href="/"><img src="/oxyyra-mark.svg" alt="" /><span><strong>Oxyyra</strong><small>Pay</small></span></Link>
    <span className="checkout-header-security"><LockKeyhole size={14} />Secure checkout</span>
    <a className="checkout-back" href={`${chatUrl}/billing`}><ArrowLeft size={14} />Billing</a>
  </div></header>;
}

export default async function CheckoutPage({ searchParams }: CheckoutPageProps) {
  const { session: token } = await searchParams;
  let plan: BillingPlan | null = null;
  let email = "";
  let message = "";

  try {
    if (!token || !process.env.BILLING_SIGNING_SECRET) {
      throw new Error("missing");
    }
    const session = await verifyBillingSession(
      token,
      process.env.BILLING_SIGNING_SECRET,
    );
    plan = await getBillingPlan(session.planId, session.productKey, "KES");
    if(plan){const quote=await checkoutQuote(session,"billing",plan.id);plan.price_cents=quote.amount_cents;}
    email = session.email;
    if (!plan) message = "This plan is not available.";
  } catch {
    message =
      "This link has expired or is invalid. Choose your plan again.";
  }

  if (!plan || !token) {
    return (
      <main className="checkout-page">
        <CheckoutHeader />
        <section className="checkout-state-card">
          <img src="/oxyyra-mark.svg" alt="" />
          <span>CHECKOUT UNAVAILABLE</span>
          <h1>Let’s start again.</h1>
          <p>{message}</p>
          <a href={`${chatUrl}/billing`}><ArrowLeft size={14} /> Return to Billing</a>
        </section>
      </main>
    );
  }

  return (
    <main className="checkout-page">
      <CheckoutHeader />

      <div className="checkout-layout checkout-minimal-layout">
        <section className="checkout-copy">
          <h1>Checkout</h1>
          <p>Review your plan and choose how to pay.</p>
        </section>

        <article className="order-card checkout-summary" aria-label="Payment summary">
          <header className="checkout-plan-row">
            <div><small>Selected plan</small><h2>{plan.name}</h2></div>
            <a href={`${chatUrl}/billing`}>Change</a>
          </header>
          <div className="checkout-price">
            <strong>{formatPlanPrice(plan)}</strong>
            <span>{plan.billing_interval === "monthly" ? "One month of access" : "24 hours of access"}</span>
          </div>
          <div className="checkout-account">
            <span>Account</span><strong>{email}</strong>
          </div>
          <CheckoutButton session={token} amount={formatPlanPrice(plan)} monthly={plan.billing_interval === "monthly"} />
          <p className="checkout-legal">
            By paying, you agree to our <Link href="/terms">terms</Link> and <Link href="/refunds">refund policy</Link>.
          </p>
        </article>
        <p className="checkout-secure-note"><LockKeyhole size={12} aria-hidden="true" />Secure, encrypted payment</p>
      </div>

      <div
        className="paybill-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="paybill-overlay-title"
      >
        <section className="paybill-overlay-card">
          <span className="paybill-overlay-badge">PAYMENT INSTRUCTIONS</span>
          <h2 id="paybill-overlay-title">Pay Oxyyra via M-PESA</h2>
          <p>Use the details below to complete your payment.</p>

          <dl className="paybill-details">
            <div>
              <dt>Paybill</dt>
              <dd>247247</dd>
            </div>
            <div>
              <dt>Account Number</dt>
              <dd>0440287931540</dd>
            </div>
          </dl>

          <p className="paybill-overlay-note">
            Paybill payment processing and confirmation are handled manually.
          </p>
        </section>
      </div>
    </main>
  );
}
