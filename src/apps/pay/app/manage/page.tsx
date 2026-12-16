import { redirect } from "next/navigation";
import { verifyBillingSession } from "../../lib/billing-session";
import { createAdminClient } from "../../lib/supabase-admin";
import { paystackSubscriptionManagementLink } from "../../lib/paystack";
import {assertCheckoutAccount} from "../../lib/commerce";

export default async function ManageSubscription({ searchParams }: { searchParams: Promise<{ session?: string }> }) {
  let destination: string | null = null;
  try {
    const { session: token } = await searchParams;
    if (!token || !process.env.BILLING_SIGNING_SECRET) throw new Error("invalid_session");
    const session = await verifyBillingSession(token, process.env.BILLING_SIGNING_SECRET);
    await assertCheckoutAccount(session);
    const admin = createAdminClient();
    const [{ data: subscription }, { data: member }] = await Promise.all([
      admin.from("organization_subscriptions").select("provider_subscription_id")
        .eq("organization_id", session.organizationId).maybeSingle(),
      admin.from("organization_members").select("role").eq("organization_id", session.organizationId)
        .eq("user_id", session.userId).eq("status", "active").maybeSingle(),
    ]);
    if (!member || !["owner", "admin"].includes(member.role) || !subscription?.provider_subscription_id) throw new Error("unavailable");
    const result = await paystackSubscriptionManagementLink(subscription.provider_subscription_id);
    const url = new URL(result.link);
    if (url.protocol !== "https:" || url.hostname !== "paystack.com" || !url.pathname.startsWith("/manage/subscriptions/")) throw new Error("invalid_link");
    destination = url.toString();
  } catch { /* Never expose subscription tokens or provider errors. */ }
  if (destination) redirect(destination);
  return <main className="checkout-page"><section className="checkout-state-card">
    <span>SUBSCRIPTION MANAGEMENT</span><h1>Return to Billing.</h1>
    <p>This link has expired or your renewal is not ready to manage yet. You can also use the management link in your Paystack subscription email.</p>
    <a href={`${process.env.NEXT_PUBLIC_OXYYRA_CHAT_URL ?? "https://chat.oxyyra.com"}/billing`}>Return to Billing</a>
  </section></main>;
}
