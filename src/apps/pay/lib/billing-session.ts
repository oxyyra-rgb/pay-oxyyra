export type BillingSessionPayload = {
  version: 1;
  productKey: "chat";
  planId: string;
  currency?: "USD" | "KES";
  organizationId: string;
  organizationName: string;
  userId: string;
  authSessionId?: string;
  quoteAmountCents?:number;
  email: string;
  issuedAt: number;
  expiresAt: number;
};

function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    "=",
  );
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function importBillingKey(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
}

export async function verifyBillingSession(token: string, secret: string) {
  if (secret.length < 32) throw new Error("billing_signing_secret_too_short");

  const [encodedPayload, encodedSignature, extra] = token.split(".");
  if (!encodedPayload || !encodedSignature || extra) {
    throw new Error("billing_session_invalid");
  }

  const valid = await crypto.subtle.verify(
    "HMAC",
    await importBillingKey(secret),
    decodeBase64Url(encodedSignature),
    new TextEncoder().encode(encodedPayload),
  );
  if (!valid) throw new Error("billing_session_invalid");

  const payload = JSON.parse(
    new TextDecoder().decode(decodeBase64Url(encodedPayload)),
  ) as BillingSessionPayload;
  const now = Math.floor(Date.now() / 1000);
  if (
    payload.version !== 1 ||
    payload.productKey !== "chat" ||
    !payload.planId ||
    !payload.organizationId ||
    !payload.organizationName ||
    !payload.userId ||
    !payload.email ||
    (payload.currency !== undefined && !["USD", "KES"].includes(payload.currency)) ||
    !Number.isFinite(payload.issuedAt) || !Number.isFinite(payload.expiresAt) ||
    payload.issuedAt > now + 60 ||
    payload.expiresAt <= now ||
    payload.expiresAt - payload.issuedAt > 15 * 60
  ) {
    throw new Error("billing_session_expired");
  }

  return payload;
}
