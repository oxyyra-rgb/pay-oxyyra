export const campaignScreens = [
  ["/", "Home / overview"], ["/workspace", "AI workspace"],
  ["/download", "Downloads"], ["/download/ai-setups", "Setup store"],
  ["/billing", "Billing"], ["/settings", "Settings"],
  ["/team", "Team"], ["/history", "History"], ["/help", "Help & support"],
] as const;
export type Promotion = { id: string; name: string; scope: "store" | "billing" | "both"; target_id: string; audience: "all" | "new_users"; new_user_days: number; percent_off: number; enabled: boolean; starts_at: string; ends_at: string | null; revision: number };
export type Quote = { original_cents: number; amount_cents: number; currency: "KES"; promotion_id: string | null; promotion_name: string | null; percent_off: number };
