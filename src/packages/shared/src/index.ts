export type MonitoringMode = "auto" | "manual";

export interface DetectedConversation {
  platform: "fake-chat" | "whatsapp-web" | string;
  conversationId: string;
  conversationLabel: string;
  messageId: string;
  latestCustomerMessage: string;
  recentMessages: Array<{
    id: string;
    author: "customer" | "moderator";
    text: string;
  }>;
  detectedAt: number;
}

export interface ReplySuggestion {
  id: string;
  label: string;
  tone: "warm" | "direct" | "playful";
  text: string;
}

export interface GenerateRepliesRequest {
  replyIdeasVersion?: 1;
  conversationId: string;
  conversationLabel?: string;
  platform: string;
  latestCustomerMessage: string;
  recentContext: Array<{
    role: "customer" | "moderator";
    text: string;
  }>;
  adjustment?: "shorter" | "playful" | "direct";
}

export interface GenerateRepliesResponse {
  generationId: string;
  suggestions: ReplySuggestion[];
  credits?: AiCreditBalance;
}

export interface AiCreditBalance {
  unlimited?: boolean;
  kind: "free" | "subscription" | "testing";
  limit: number;
  used: number;
  pending: number;
  remaining: number;
  paid: boolean;
  workspaceAllowed: boolean;
  canManageBilling: boolean;
  periodEnd: string | null;
}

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

function encodeBase64Url(value: Uint8Array) {
  let binary = "";
  value.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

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
    ["sign", "verify"],
  );
}

export async function signBillingSession(
  payload: BillingSessionPayload,
  secret: string,
) {
  if (secret.length < 32) throw new Error("billing_signing_secret_too_short");

  const encodedPayload = encodeBase64Url(
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    await importBillingKey(secret),
    new TextEncoder().encode(encodedPayload),
  );
  return `${encodedPayload}.${encodeBase64Url(new Uint8Array(signature))}`;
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
  if (
    payload.version !== 1 ||
    payload.productKey !== "chat" ||
    !payload.planId ||
    !payload.organizationId ||
    !payload.userId ||
    !payload.email ||
    (payload.currency !== undefined && !["USD", "KES"].includes(payload.currency)) ||
    payload.expiresAt <= Math.floor(Date.now() / 1000)
  ) {
    throw new Error("billing_session_expired");
  }

  return payload;
}

export type ExtensionMessage =
  | {
      type: "OXYYRA_CONVERSATION_DETECTED";
      payload: DetectedConversation;
    }
  | {
      type: "OXYYRA_GET_ACTIVE_CONVERSATION";
    }
  | {
      type: "OXYYRA_INSERT_REPLY";
      payload: {
        conversationId: string;
        text: string;
      };
    }
  | {
      type: "OXYYRA_INSERT_RESULT";
      payload: {
        ok: boolean;
        reason?: "conversation_changed" | "composer_missing";
      };
    };

const clean = (text: string) => text.trim().replace(/\s+/g, " ");

export function createMockSuggestions(
  conversation: DetectedConversation,
): ReplySuggestion[] {
  const customerMessage = clean(conversation.latestCustomerMessage);
  const isQuestion = customerMessage.endsWith("?");

  return [
    {
      id: `${conversation.messageId}-warm`,
      label: "Warm & helpful",
      tone: "warm",
      text: isQuestion
        ? "Absolutely — happy to help with that. Let me check the details for you and I’ll make sure we get you a clear answer."
        : "Thanks for sharing that with me. I understand where you’re coming from, and I’m here to help you get this sorted.",
    },
    {
      id: `${conversation.messageId}-direct`,
      label: "Clear & direct",
      tone: "direct",
      text: isQuestion
        ? "Yes, I can help with that. I’m checking the details now and will confirm the next step shortly."
        : "I understand. I’m reviewing this now and will guide you through the next step.",
    },
    {
      id: `${conversation.messageId}-playful`,
      label: "Light & friendly",
      tone: "playful",
      text: isQuestion
        ? "You’ve got it ✨ Let me take a quick look and I’ll come back with the best next step."
        : "Got you ✨ Let’s get this untangled — I’m taking a look now and we’ll sort out the next step together.",
    },
  ];
}
