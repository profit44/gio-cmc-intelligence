/**
 * Makes sure public/GIO_CMC_DEMO.mp4 is present before `next build`.
 * The file is already in git; Vercel file-upload deploys omit it because it is
 * larger than the connector's 8 MB inline limit, so the production build
 * downloads the same bytes from the public GitHub release when needed.
 */
import { createWriteStream, existsSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { mkdir, unlink } from "node:fs/promises";
import path from "node:path";

const DEST = path.join(process.cwd(), "public", "GIO_CMC_DEMO.mp4");
const SIZE = 14_111_231;
const SHA1 = "1a7f932ef3aa04335190831e57abbc3fdb0cb67f";
const URLS = [
  "https://github.com/profit44/gio-cmc-intelligence/releases/download/v1.0-demo/GIO_CMC_DEMO.mp4",
  "https://raw.githubusercontent.com/profit44/gio-cmc-intelligence/main/public/GIO_CMC_DEMO.mp4",
];

function sha1File(file) {
  return createHash("sha1").update(readFileSync(file)).digest("hex");
}

function ok(file) {
  return existsSync(file) && statSync(file).size === SIZE && sha1File(file) === SHA1;
}

if (ok(DEST)) {
  console.log("demo video already present and verified");
  process.exit(0);
}

await mkdir(path.dirname(DEST), { recursive: true });

let lastErr = "no urls";
for (const url of URLS) {
  try {
    console.log("downloading demo video from", url);
    const res = await fetch(url, { redirect: "follow" });
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    await pipeline(Readable.fromWeb(res.body), createWriteStream(DEST));
    if (!ok(DEST)) {
      throw new Error(`checksum mismatch: size ${statSync(DEST).size} sha1 ${sha1File(DEST)}`);
    }
    console.log("demo video ready", SIZE, "bytes");
    process.exit(0);
  } catch (e) {
    lastErr = e instanceof Error ? e.message : String(e);
    console.error("download failed:", lastErr);
    if (existsSync(DEST) && !ok(DEST)) await unlink(DEST).catch(() => {});
  }
}
console.error("Failed to obtain public/GIO_CMC_DEMO.mp4:", lastErr);
process.exit(1);
