import { chromium, devices } from "@playwright/test";
const b = await chromium.launch();
const base = "http://localhost:3210";
const d = await b.newPage({ viewport: { width: 1440, height: 900 } });
await d.goto(base); await d.waitForSelector("[data-testid=regime]", { timeout: 30000 });
for (const t of ["overview", "scanner", "risk", "agent", "alerts", "compare", "method"]) {
  await d.goto(`${base}/#${t}`); await d.waitForTimeout(t === "agent" || t === "compare" ? 3500 : 1800);
  await d.screenshot({ path: `submission/screenshots/desktop-${t}.png`, fullPage: false });
}
const m = await b.newPage({ ...devices["Pixel 7"] });
await m.goto(base); await m.waitForSelector("[data-testid=regime]", { timeout: 30000 });
for (const t of ["overview", "scanner", "agent"]) { await m.goto(`${base}/#${t}`); await m.waitForTimeout(2500); await m.screenshot({ path: `submission/screenshots/android-${t}.png` }); }
await b.close();
