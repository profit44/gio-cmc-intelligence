import { runCompare } from "@/lib/agent";
import { CDN_CACHE, fail, json } from "@/lib/http";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    const s = new URL(req.url).searchParams.get("symbols") ?? "";
    return json(await runCompare(s.split(",")), { cache: CDN_CACHE });
  } catch (e) { return fail(e); }
}
