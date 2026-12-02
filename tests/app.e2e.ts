import { expect, test } from "@playwright/test";

test.describe("GIO CMC Intelligence UI", () => {
  test("market overview loads with source badges, KPIs, charts and table", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page.getByTestId("page-title")).toHaveText("Live Market Intelligence");
    await expect(page.getByTestId("regime")).toContainText("Market regime");
    await expect(page.getByTestId("kpis")).toContainText("Total market cap");
    await expect(page.getByTestId("source-badge").first()).toBeVisible();
    await expect(page.locator("[data-testid=asset-table] tbody tr").first()).toContainText("BTC");
    await expect(page.locator(".recharts-surface").first()).toBeVisible();
    await page.getByTestId("asset-search").fill("eth");
    await expect(page.locator("[data-testid=asset-table] tbody tr").first()).toContainText("ETH");
    await expect(page.getByTestId("trending")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("scanner shows ranked scores, breakdown and FACT/ESTIMATE reasons", async ({ page, isMobile }) => {
    await page.goto("/#scanner");
    await expect(page.getByTestId("page-title")).toHaveText("AI Opportunity Scanner");
    await expect(page.locator("[data-testid=scanner-list] .li").first()).toBeVisible();
    const detail = page.getByTestId("scanner-detail");
    await expect(detail).toContainText("Score breakdown");
    await expect(detail).toContainText("FACT");
    await expect(detail).toContainText("ESTIMATE");
    await expect(detail).toContainText("Confidence methodology");
    await page.locator("[data-testid=scanner-list] .li").nth(2).click();
    await expect(page.locator("[data-testid=scanner-list] .li.sel")).toHaveCount(1);
    if (!isMobile) await expect(page.locator(".recharts-scatter")).toBeVisible();
  });

  test("risk tab lists flags and what is not assessed", async ({ page }) => {
    await page.goto("/#risk");
    await expect(page.getByTestId("page-title")).toHaveText("Risk Intelligence");
    await expect(page.getByTestId("not-assessed")).toContainText("rug-pull");
    await expect(page.getByTestId("risk-list")).toBeVisible();
  });

  test("research agent produces a sourced report and a market brief", async ({ page }) => {
    await page.goto("/#agent");
    await expect(page.getByTestId("agent-report")).toContainText("Bitcoin (BTC)", { timeout: 30_000 });
    await expect(page.getByTestId("agent-steps")).toContainText("fetch_market_universe");
    await page.getByTestId("agent-input").fill("ETH");
    await page.getByTestId("agent-run").click();
    await expect(page.getByTestId("agent-report")).toContainText("Ethereum (ETH)", { timeout: 30_000 });
    await expect(page.getByTestId("agent-report")).toContainText("/v3/cryptocurrency/listings/latest");
    await expect(page.getByTestId("agent-opinion")).toContainText("not a prediction or a recommendation");
    await expect(page.getByTestId("data-quality")).toBeVisible();
    await page.getByTestId("agent-brief").click();
    await expect(page.getByTestId("brief")).toContainText("Top attention", { timeout: 30_000 });
  });

  test("smart alerts: add a rule, it persists and triggers", async ({ page }) => {
    await page.goto("/#alerts");
    await page.getByTestId("alert-symbol").fill("BTC");
    await page.getByTestId("alert-metric").selectOption("price");
    await page.getByTestId("alert-op").selectOption(">");
    await page.getByTestId("alert-value").fill("1");
    await page.getByTestId("alert-add").click();
    await expect(page.getByTestId("alert-rules")).toContainText("Price (USD) above 1");
    await expect(page.getByTestId("alert-triggers")).toContainText("BTC: Price (USD)");
    await page.reload();
    await expect(page.getByTestId("alert-rules")).toContainText("Price (USD) above 1");
    await page.getByTestId("alert-value").fill("abc");
    await page.getByTestId("alert-add").click();
    await expect(page.getByText("value must be a number")).toBeVisible();
  });

  test("comparison engine renders table, chart and conclusions", async ({ page }) => {
    await page.goto("/#compare");
    await expect(page.getByTestId("compare-conclusions")).toContainText("strongest 7-day performance", { timeout: 30_000 });
    await expect(page.getByTestId("compare-table")).toContainText("Market cap");
    await expect(page.getByTestId("compare-table").locator("th")).toHaveCount(4);
  });

  test("API & method tab shows datasets, endpoints and call log", async ({ page }) => {
    await page.goto("/#method");
    await expect(page.getByTestId("mode-card")).toContainText(/Keyless|Authenticated|snapshot/);
    await expect(page.getByTestId("dataset-table")).toContainText("/v1/global-metrics/quotes/latest");
    await expect(page.getByTestId("call-log")).toBeVisible();
  });

  test("navigation works and there is no horizontal page overflow", async ({ page, isMobile }) => {
    await page.goto("/");
    const prefix = isMobile ? "mnav" : "nav";
    for (const t of ["scanner", "risk", "compare", "overview"]) {
      await page.getByTestId(`${prefix}-${t}`).click();
      await expect(page.getByTestId("page-title")).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    }
  });
});

test("security: the API key name/value never reaches the client bundle", async ({ page, request }) => {
  const scripts: string[] = [];
  page.on("response", async (r) => { if (r.url().endsWith(".js")) scripts.push(await r.text()); });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const all = scripts.join("\n");
  // Server-only modules (env reading, CMC fetch with the key header) must not be bundled for the browser.
  expect(all).not.toContain("configFromEnv");
  expect(all).not.toContain("env.CMC_API_KEY");
  expect(all).not.toContain("\"X-CMC_PRO_API_KEY\"]=");
  // When the server is started with a canary key (see scripts/security-scan.ts), its value must not appear.
  if (process.env.E2E_KEY_CANARY) {
    expect(all).not.toContain(process.env.E2E_KEY_CANARY);
    const html = await (await request.get("/")).text();
    expect(html).not.toContain(process.env.E2E_KEY_CANARY);
  }
  const h = await (await request.get("/api/health")).json();
  expect(Object.keys(h)).not.toContain("apiKey");
  const head = await request.get("/");
  expect(head.headers()["x-frame-options"]).toBe("DENY");
  expect(head.headers()["x-powered-by"]).toBeUndefined();
});
