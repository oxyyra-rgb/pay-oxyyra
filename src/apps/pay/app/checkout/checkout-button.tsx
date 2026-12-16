"use client";

import { ArrowUpRight, CreditCard, LockKeyhole, Smartphone } from "lucide-react";
import { useState } from "react";

export default function CheckoutButton({ session, amount, monthly = false }: { session: string; amount: string; monthly?: boolean }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"mpesa" | "card">(monthly ? "mpesa" : "card");

  async function continueToPaystack() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ session, paymentMethod }),
      });
      const result = (await response.json()) as {
        authorizationUrl?: string;
        error?: string;
      };
      if (!response.ok || !result.authorizationUrl) {
        throw new Error(result.error ?? "Checkout could not start.");
      }
      const destination = new URL(result.authorizationUrl);
      if (destination.protocol !== "https:" || destination.hostname !== "checkout.paystack.com") throw new Error("Invalid payment provider link.");
      window.location.assign(destination.toString());
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Checkout could not start.",
      );
      setLoading(false);
    }
  }

  return (
    <>
      {monthly && <fieldset className="checkout-methods" disabled={loading}>
        <legend>Payment method</legend>
        <label><span className="checkout-method-icon"><Smartphone size={18} aria-hidden="true" /></span><span className="checkout-method-copy"><strong>Mobile money</strong><small>M-PESA, Airtel Money, M-PESA Till</small></span><input type="radio" name="payment-method" value="mpesa" checked={paymentMethod === "mpesa"} onChange={() => setPaymentMethod("mpesa")} /></label>
        <label><span className="checkout-method-icon"><CreditCard size={18} aria-hidden="true" /></span><span className="checkout-method-copy"><strong>Card</strong><small>Debit or credit card</small></span><input type="radio" name="payment-method" value="card" checked={paymentMethod === "card"} onChange={() => setPaymentMethod("card")} /></label>
        <p aria-live="polite">{paymentMethod === "mpesa" ? "No automatic deductions. Renew manually each month." : "Renews monthly until you cancel."}</p>
      </fieldset>}
      {error && <div className="checkout-error" role="alert">{error}</div>}
      <button
        className="secure-checkout-button"
        type="button"
        disabled={loading}
        aria-busy={loading}
        onClick={() => void continueToPaystack()}
      >
        {loading ? "Opening secure checkout..." : `Pay ${amount}`}
        {loading ? <LockKeyhole size={15} /> : <ArrowUpRight size={15} />}
      </button>
    </>
  );
}
