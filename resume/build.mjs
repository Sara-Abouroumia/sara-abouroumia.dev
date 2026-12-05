// Prints resume/resume.html to a PDF with headless Chrome.
//
//   npm run resume                 -> public/Sara_Abouroumia_Resume.pdf
//   node resume/build.mjs out.pdf  -> any other path (for a test render)
//
// Chrome rather than a PDF library: the CV is laid out with ordinary CSS
// (flex rows, grid columns, @page for A4 and margins), and Chrome's print
// engine is the one that renders that CSS exactly as written.

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "resume.html");
const out = resolve(
  process.argv[2] ?? join(here, "..", "public", "Sara_Abouroumia_Resume.pdf"),
);

// CHROME_PATH wins; otherwise the usual install locations per platform.
const candidates = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const chrome = candidates.find((p) => existsSync(p));
if (!chrome) {
  console.error("No Chrome or Edge found. Set CHROME_PATH to its executable.");
  process.exit(1);
}

// A throwaway profile, so the print never touches your real browser profile.
// Deleted in `finally`, even when the print fails: leftover profiles pile up
// (hundreds of them once filled the disk).
const profile = mkdtempSync(join(tmpdir(), "resume-chrome-"));
try {
  const result = spawnSync(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      `--user-data-dir=${profile}`,
      // No date, title or URL printed in the page margins.
      "--no-pdf-header-footer",
      // Let the fonts load before printing.
      "--virtual-time-budget=5000",
      `--print-to-pdf=${out}`,
      pathToFileURL(source).href,
    ],
    { encoding: "utf8", timeout: 60_000 },
  );
  if (result.status !== 0 || !existsSync(out)) {
    console.error(result.stderr || "Chrome did not produce a PDF.");
    process.exit(1);
  }
  console.log(`Wrote ${out} (${Math.round(statSync(out).size / 1024)} KB)`);
} finally {
  rmSync(profile, { recursive: true, force: true });
}
