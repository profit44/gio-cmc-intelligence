/**
 * Repository secret scan. Fails if any tracked/untracked (non-ignored) file looks like it contains a CMC key
 * or another credential, or if a real .env file would be committed.
 *   npm run security:scan
 */
import { execSync } from "node:child_process";
import fs from "node:fs";

const files = execSync("git ls-files --cached --others --exclude-standard", { encoding: "utf8" }).split("\n").filter(Boolean);
const PATTERNS: [string, RegExp][] = [
  ["CMC key assignment", /CMC_(?:PRO_)?API_KEY\s*=\s*['"]?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i],
  ["CMC key header with value", /X-CMC_PRO_API_KEY["']?\s*[:=]\s*["'][0-9a-f]{8}-[0-9a-f]{4}/i],
  ["OpenAI-style key", /\bsk-[A-Za-z0-9]{32,}/],
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9]{30,}/],
  ["Vercel token", /\bvercel_[A-Za-z0-9]{20,}/i],
  ["Private key block", /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/],
];
const problems: string[] = [];
for (const f of files) {
  if (/^\.env(\.|$)/.test(f.split("/").pop()!) && !f.endsWith(".env.example")) problems.push(`${f}: env file would be committed`);
  if (!fs.existsSync(f) || fs.statSync(f).size > 2_000_000) continue;
  const text = fs.readFileSync(f, "utf8");
  for (const [name, re] of PATTERNS) if (re.test(text)) problems.push(`${f}: ${name}`);
}
const ignore = fs.readFileSync(".gitignore", "utf8");
if (!/^\.env$/m.test(ignore)) problems.push(".gitignore does not ignore .env");
if (problems.length) { console.error("SECRET SCAN FAILED\n" + problems.join("\n")); process.exit(1); }
console.log(`Secret scan passed: ${files.length} files checked, .env ignored.`);
