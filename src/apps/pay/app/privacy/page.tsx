import PolicyShell from "../policy-shell";

export default function PrivacyPage() {
  return (
    <PolicyShell
      eyebrow="PAYMENT PRIVACY"
      title="Only the payment data we need."
      intro="Oxyyra Pay stores billing records required to activate plans, support customers and prevent fraud."
    >
      <section>
        <h2>Information processed</h2>
        <p>
          We process your Oxyyra account ID, workspace, email address, selected
          product and plan, transaction reference, amount, currency, payment
          status and access period.
        </p>
      </section>
      <section>
        <h2>Card and payment details</h2>
        <p>
          Paystack handles the payment form. Oxyyra does not receive or store
          your full card number, PIN, CVV or mobile-money credentials.
        </p>
      </section>
      <section>
        <h2>Why records are retained</h2>
        <p>
          Billing records are used for subscription activation, receipts,
          support, refunds, accounting, fraud prevention and legal compliance.
        </p>
      </section>
      <section>
        <h2>Access and deletion</h2>
        <p>
          Account privacy requests can be submitted through the Help & Support
          section in Oxyyra Chat. Some transaction records may need to be
          retained for legal, tax or dispute obligations.
        </p>
      </section>
    </PolicyShell>
  );
}
