import { runMarketBrief } from "@/lib/agent";
import { CDN_CACHE, fail, json } from "@/lib/http";
export const dynamic = "force-dynamic";
export async function GET() {
  try { return json(await runMarketBrief(), { cache: CDN_CACHE }); } catch (e) { return fail(e); }
}
