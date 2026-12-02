import { cacheStats, callLog, configFromEnv, creditsSpent, modeOf } from "@/lib/cmc/client";
import { ENDPOINTS } from "@/lib/cmc/endpoints";
import { json } from "@/lib/http";
export const dynamic = "force-dynamic";
/** Evidence of real API calls made by THIS server instance: endpoint, HTTP status, CMC status, credit_count. The key is never included. */
export async function GET() {
  const cfg = configFromEnv();
  return json({ mode: modeOf(cfg), creditsSpentThisInstance: creditsSpent(), calls: callLog(), cache: cacheStats(), endpoints: Object.values(ENDPOINTS) });
}
