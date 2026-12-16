import type { ReactNode } from "react";
import { Check } from "lucide-react";

export type SubscriptionCardPlan = {
  id: string;
  name: string;
  billing_interval: string;
  monthly_action_limit: number;
  included_seats: number;
  device_limit_per_user: number;
  features: string[];
};

/** One presentation for Billing, subscription dialogs and signed checkout. */
export default function SubscriptionPlanCard({ plan, price, action, promotion, additionalSeats, children, className = "" }: {
  plan: SubscriptionCardPlan;
  price: ReactNode;
  action: ReactNode;
  promotion?: ReactNode;
  additionalSeats?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return <article className={`pricing-card oxyyra-plan-card ${plan.id === "pro" ? "recommended" : ""} ${className}`}>
    <div className="plan-badge-slot">{plan.id === "pro" && <em>POPULAR</em>}</div>
    <header>
      <div><h3>{plan.name}</h3><p>{plan.included_seats === 1 ? "1 seat" : `${plan.included_seats} seats included`}</p></div>
      <span><strong>{price}</strong>{plan.billing_interval === "day" ? "/day" : "/mo"}</span>
    </header>
    <div className="plan-limit"><strong>{plan.monthly_action_limit.toLocaleString()}</strong><span>generations {plan.billing_interval === "day" ? "/ 24 hours" : "/ month"}</span></div>
    <ul>
      {promotion && <li className="plan-promo">{promotion}</li>}
      {(Array.isArray(plan.features) ? plan.features : []).map(feature => <li key={feature}><Check size={14} />{feature}</li>)}
      <li><Check size={14} />{plan.device_limit_per_user} active devices / user</li>
      {additionalSeats && <li><Check size={14} />Extra seats: {additionalSeats}/mo</li>}
    </ul>
    {children}
    {action}
  </article>;
}
