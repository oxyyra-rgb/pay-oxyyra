import PolicyShell from "../policy-shell";

export default function RefundsPage() {
  return (
    <PolicyShell
      eyebrow="REFUNDS & CANCELLATIONS"
      title="Fair handling when something goes wrong."
      intro="Oxyyra plans provide immediate digital access, so refund eligibility depends on payment and service usage."
    >
      <section>
        <h2>Duplicate or incorrect charges</h2>
        <p>
          Report a duplicate, incorrect or unrecognized charge through Oxyyra
          Chat support as soon as possible. We will investigate it with the
          Paystack transaction reference.
        </p>
      </section>
      <section>
        <h2>24-Hour Pass</h2>
        <p>
          A Pass can be reviewed for a refund if Oxyyra failed to activate it or
          the service was unavailable for a material part of the purchased
          period. Used AI actions normally make the Pass non-refundable.
        </p>
      </section>
      <section>
        <h2>Monthly plans</h2>
        <p>
          Cancelling stops future renewals and leaves access active until the
          current paid period ends. Partial-month refunds are not automatic, but
          verified service failures and billing errors will be reviewed fairly.
        </p>
      </section>
      <section>
        <h2>Payment reversals</h2>
        <p>
          A reversed, disputed or refunded payment may pause the related Oxyyra
          subscription. This policy does not limit rights that cannot legally be
          excluded in your country.
        </p>
      </section>
    </PolicyShell>
  );
}
