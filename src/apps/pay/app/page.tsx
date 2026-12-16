import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  Clock3,
  CreditCard,
  FileImage,
  Layers3,
  LockKeyhole,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";

const chatUrl =
  process.env.NEXT_PUBLIC_OXYYRA_CHAT_URL ?? "https://chat.oxyyra.com";

const plans = [
  {
    id: "day",
    name: "24-Hour Pass",
    price: "$3",
    period: "one time",
    actions: "40 AI actions",
    icon: Clock3,
    features: ["One moderator", "One device", "Workspace and extension"],
  },
  {
    id: "solo",
    name: "Solo",
    price: "$19",
    period: "per month",
    actions: "400 AI actions",
    icon: MessagesSquare,
    features: ["Two devices", "Full reply history", "Basic AI voice training"],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$39",
    period: "per month",
    actions: "1,000 AI actions",
    icon: Sparkles,
    featured: true,
    features: ["Image and file tools", "Conversation memory", "Advanced analytics"],
  },
  {
    id: "team",
    name: "Team",
    price: "$99",
    period: "per month",
    actions: "2,500 shared actions",
    icon: Users,
    features: ["Three seats", "Shared AI voice", "Roles and handovers"],
  },
];

export default function PayHome() {
  return (
    <main className="pay-home">
      <header className="site-header">
        <Link className="pay-brand" href="/">
          <img src="/oxyyra-mark.svg" alt="" />
          <span>
            <strong>Oxyyra</strong>
            <small>Pay</small>
          </span>
        </Link>
        <nav>
          <a href="#plans">Plans</a>
          <Link href="/support">Support</Link>
          <a className="header-action" href={`${chatUrl}/billing`}>
            Open Chat billing <ArrowUpRight size={14} />
          </a>
        </nav>
      </header>

      <section className="pay-hero">
        <div className="hero-copy">
          <span className="status-pill">
            <i /> Oxyyra billing, in one place
          </span>
          <h1>
            One checkout.
            <br />
            Every <em>Oxyyra</em> tool.
          </h1>
          <p>
            Choose access, pay securely through Paystack, and return to work
            with your plan ready.
          </p>
          <div className="hero-actions">
            <a className="primary-action" href={`${chatUrl}/billing`}>
              Choose a plan <ArrowUpRight size={16} />
            </a>
            <span>
              <ShieldCheck size={15} />
              Oxyyra never stores your card details
            </span>
          </div>
        </div>

        <div className="payment-visual" aria-label="Oxyyra Pay product overview">
          <div className="visual-glow" />
          <article className="checkout-preview">
            <header>
              <span>
                <img src="/oxyyra-mark.svg" alt="" />
                Oxyyra Chat
              </span>
              <BadgeCheck size={17} />
            </header>
            <div className="preview-plan">
              <span>
                <Sparkles size={16} />
              </span>
              <div>
                <small>SELECTED PLAN</small>
                <strong>Pro</strong>
                <p>1,000 AI actions every month</p>
              </div>
              <b>$39</b>
            </div>
            <div className="preview-line">
              <span>Workspace</span>
              <strong>Oxyyra Studio</strong>
            </div>
            <div className="preview-line">
              <span>Payment</span>
              <strong>Secure Paystack checkout</strong>
            </div>
            <button>
              Continue securely <LockKeyhole size={14} />
            </button>
          </article>
          <div className="connected-products">
            <span><MessagesSquare size={15} /> Chat</span>
            <i />
            <span><Layers3 size={15} /> More tools ready</span>
          </div>
        </div>
      </section>

      <section className="trust-row">
        <span><LockKeyhole size={15} /> Signed checkout links</span>
        <span><CreditCard size={15} /> Paystack-secured payments</span>
        <span><ShieldCheck size={15} /> Server-verified activation</span>
      </section>

      <section className="plans-section" id="plans">
        <div className="section-heading">
          <span>Oxyyra Chat plans</span>
          <h2>Start for a day. Stay for the speed.</h2>
          <p>
            Every plan has a hard usage limit. File and image tools are reserved
            for higher-capacity plans.
          </p>
        </div>
        <div className="pay-plan-grid">
          {plans.map((plan) => {
            const Icon = plan.icon;
            return (
              <article
                className={`pay-plan-card ${plan.featured ? "featured" : ""}`}
                key={plan.id}
              >
                {plan.featured && <em>Most popular</em>}
                <span className="plan-icon"><Icon size={17} /></span>
                <h3>{plan.name}</h3>
                <div className="plan-price">
                  <strong>{plan.price}</strong>
                  <small>{plan.period}</small>
                </div>
                <p>{plan.actions}</p>
                <ul>
                  {plan.features.map((feature) => (
                    <li key={feature}><Check size={13} /> {feature}</li>
                  ))}
                </ul>
                <a href={`${chatUrl}/billing`}>
                  Choose {plan.name} <ArrowUpRight size={14} />
                </a>
              </article>
            );
          })}
        </div>
      </section>

      <section className="capability-note">
        <span><FileImage size={19} /></span>
        <div>
          <small>CAPABILITY-BASED ACCESS</small>
          <h2>Heavy tools use the right plan.</h2>
          <p>
            Text generation costs one action. Image analysis uses three actions,
            while document analysis uses five.
          </p>
        </div>
        <a href={`${chatUrl}/billing`}>Compare in Billing <ArrowUpRight size={14} /></a>
      </section>

      <footer>
        <Link className="pay-brand" href="/">
          <img src="/oxyyra-mark.svg" alt="" />
          <span><strong>Oxyyra</strong><small>Pay</small></span>
        </Link>
        <nav>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/refunds">Refunds</Link>
          <Link href="/support">Support</Link>
        </nav>
        <p>Payments processed securely through Paystack.</p>
      </footer>
    </main>
  );
}
