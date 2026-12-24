import { createAPI } from "./api.mjs";
import { Backend } from "./backend.mjs";
import { Publisher } from "./publisher.mjs";

function key(group: string, legacy: string): string {
  const values = JSON.parse(Deno.env.get(group) ?? "{}");
  return values.default || Deno.env.get(legacy) || "";
}
const origin = Deno.env.get("SUPABASE_URL")!;
const publishable = key("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
const secret = key("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
if (!origin || !publishable || !secret) throw new Error("Missing platform credentials.");
const backend = new Backend({origin,publishable,secret});
const publisher = new Publisher(Deno.env.get("VANNRITI_GITHUB_TOKEN"));
Deno.serve(createAPI({backend,publisher}));
