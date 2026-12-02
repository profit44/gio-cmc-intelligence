import { runResearch } from "@/lib/agent";
import { CDN_CACHE, fail, json } from "@/lib/http";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams.get("q") ?? "";
    return json(await runResearch(q), { cache: CDN_CACHE });
  } catch (e) { return fail(e); }
}
