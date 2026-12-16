import PolicyShell from "../policy-shell";

export default function TermsPage() {
  return (
    <PolicyShell
      eyebrow="TERMS"
      title="Clear terms for clear access."
      intro="These terms apply when you purchase or manage an Oxyyra product through Oxyyra Pay."
    >
      <section>
        <h2>1. What Oxyyra Pay provides</h2>
        <p>
          Oxyyra Pay is a billing portal for software products owned by Oxyyra.
          It is not a bank, wallet, money-transfer service or stored-value
          account. Payments are processed by Paystack.
        </p>
      </section>
      <section>
        <h2>2. Eligibility</h2>
        <p>
          You must be at least 18 years old and able to enter a binding agreement
          to purchase an Oxyyra plan.
        </p>
      </section>
      <section>
        <h2>3. Plans and usage</h2>
        <p>
          Each plan includes a defined access period, action limit, device limit
          and set of capabilities. Unused actions do not roll over unless the
          plan expressly says otherwise.
        </p>
      </section>
      <section>
        <h2>4. Renewals and cancellation</h2>
        <p>
          Card subscriptions renew monthly until cancelled. M-PESA payments
          provide one month of access without automatic deductions. When that
          month ends, return to Billing to pay again if you want to continue.
        </p>
      </section>
      <section>
        <h2>5. Responsible use</h2>
        <p>
          You may not use Oxyyra for unlawful activity, fraud, exploitation,
          harassment, impersonation or any use prohibited by the platform where
          a conversation takes place.
        </p>
      </section>
      <section>
        <h2>6. Service availability</h2>
        <p>
          We work to keep Oxyyra available and accurate, but AI suggestions can
          be imperfect. A human user remains responsible for reviewing every
          reply before it is sent.
        </p>
      </section>
    </PolicyShell>
  );
}
