// Public storefront metadata only. Never include the private voice or examples here.
export type StoreCategory = "moderation" | "business" | "personality" | "template";
export type StoreMetadata = {
  id: string; name: string; description: string; category: StoreCategory;
  price_kes: number; package_version: number; features: string[];
  preview: { incoming: string; reply: string };
};
function label(value: unknown, name: string, maximum: number, minimum = 1) {
  if (typeof value !== "string" || value.length > maximum || value.trim().length < minimum || value.includes("\0"))
    throw new Error(`Store ${name} must contain ${minimum}–${maximum} characters.`);
  return value;
}
export function parseStoreMetadata(value: unknown, path: string): StoreMetadata {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Add a store object with the package details.");
  const row = value as Record<string, unknown>;
  const allowed = ["id", "name", "description", "category", "price_kes", "package_version", "features", "preview"];
  if (Object.keys(row).some((key) => !allowed.includes(key))) throw new Error("Store metadata contains an unsupported field.");
  const id = label(row.id, "id", 80);
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)) throw new Error("Store id must be a lowercase hyphenated identifier.");
  const filename = path.split("/").at(-1);
  const featured = filename === "oxyyra-chat-moderation.json";
  const template = filename === "oxyyra-ai-setup-template.json";
  const category = row.category;
  if (!path.startsWith("packages/") || !/^[a-zA-Z0-9_/-]+\.json$/.test(path) || path.includes("..")) throw new Error("Upload a JSON file inside the packages folder.");
  if (featured ? id !== "chat-moderation-of" || category !== "moderation" : template ? id !== "blank-template" || category !== "template" : !["business", "personality"].includes(String(category)) || ["chat-moderation-of", "blank-template"].includes(id))
    throw new Error("Reserved filenames identify the two featured setups; other packages must be business or personality setups.");
  if (!Number.isSafeInteger(row.package_version) || Number(row.package_version) < 1) throw new Error("Package version must be a positive integer.");
  if (typeof row.price_kes !== "number" || !Number.isFinite(row.price_kes) || row.price_kes < 0 || row.price_kes > 100000 || !Number.isSafeInteger(row.price_kes * 100) || (template ? row.price_kes !== 0 : row.price_kes < 3))
    throw new Error("Use a KES price of at least 3; only the template is free.");
  if (!Array.isArray(row.features) || row.features.length < 1 || row.features.length > 8) throw new Error("Add 1–8 store features.");
  const preview = row.preview as Record<string, unknown> | undefined;
  if (!preview || typeof preview !== "object" || Array.isArray(preview) || Object.keys(preview).some((key) => !["incoming", "reply"].includes(key))) throw new Error("Add an incoming/reply store preview.");
  return {
    id, name: label(row.name, "name", 100), description: label(row.description, "description", 500),
    category: category as StoreCategory, price_kes: row.price_kes, package_version: row.package_version as number,
    features: row.features.map((item) => label(item, "feature", 180)),
    preview: { incoming: label(preview.incoming, "preview incoming", 180, template ? 0 : 1), reply: label(preview.reply, "preview reply", 240, template ? 0 : 1) },
  };
}
