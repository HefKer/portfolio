#!/usr/bin/env node
// Renders the print route to the resume document with headless Chromium.
//
// Playwright is a devDependency and is never invoked by `pnpm build`: the
// Cloudflare Pages build must have no path that can be broken by a browser
// download. See docs/adr/0001-resume-pdf-pipeline.md.
//
//   pnpm resume:document                build, render, assert one page
//   pnpm resume:document --skip-build   reuse an existing dist/
//
// On a distro where Playwright's bundled Chromium can't run (NixOS, say), set
// RESUME_DOCUMENT_BROWSER to a Chromium-family executable.

import { mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { PDFDocument } from "pdf-lib";
import { chromium } from "playwright";
import { build, preview } from "astro";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PRINT_ROUTE = "/resume/print/";

const args = process.argv.slice(2);
const outPath = resolve(ROOT, "public/resume.pdf");

if (!args.includes("--skip-build")) {
  await build({ root: ROOT, logLevel: "warn" });
}

const server = await preview({ root: ROOT, logLevel: "warn" });
const url = `http://localhost:${server.port}${PRINT_ROUTE}`;

const browser = await chromium.launch({
  executablePath: process.env.RESUME_DOCUMENT_BROWSER || undefined,
});

try {
  const page = await browser.newPage();
  const response = await page.goto(url, { waitUntil: "networkidle" });

  if (!response?.ok()) {
    throw new Error(`${url} responded ${response?.status() ?? "not at all"}`);
  }

  // Fonts have to be resolved before the snapshot, or the layout measured for
  // pagination is not the layout that gets printed.
  await page.evaluate(() => document.fonts.ready.then(() => {}));

  await mkdir(dirname(outPath), { recursive: true });
  await page.pdf({
    path: outPath,
    // The print stylesheet owns the page size and margins via @page.
    preferCSSPageSize: true,
    printBackground: true,
  });
} finally {
  await browser.close();
  await server.stop();
}

const pages = (await PDFDocument.load(await readFile(outPath))).getPageCount();

if (pages !== 1) {
  // Not a nicety: this is what converts silent resume bloat into a failure.
  console.error(`✗ ${outPath} is ${pages} pages. The resume document is one page.`);
  process.exit(1);
}

console.log(`✓ ${outPath} — 1 page`);
