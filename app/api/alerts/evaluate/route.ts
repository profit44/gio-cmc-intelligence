import { runAlerts } from "@/lib/agent";
import { fail, json } from "@/lib/http";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    const text = await req.text();
    if (text.length > 20_000) return json({ error: "Body too large" }, { status: 413 });
    let body: any;
    try { body = JSON.parse(text || "{}"); } catch { return json({ error: "Invalid JSON" }, { status: 400 }); }
    return json(await runAlerts(body?.rules));
  } catch (e) { return fail(e); }
}
