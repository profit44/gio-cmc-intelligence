import { getMarketBundle } from "@/lib/data";
import { CDN_CACHE, fail, json } from "@/lib/http";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const b = await getMarketBundle();
    // Only let the CDN cache live data; snapshot fallbacks should be retried on the next request.
    return json(b, { cache: b.overall === "snapshot" ? "no-store" : CDN_CACHE });
  } catch (e) { return fail(e); }
}
