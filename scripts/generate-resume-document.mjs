#!/usr/bin/env node
// Renders the print route to the resume document with headless Chromium.
//
// Playwright is a devDependency and is never invoked by `pnpm build`: the
// Cloudflare Pages build must have no path that can be broken by a browser
// download. See docs/adr/0001-resume-pdf-pipeline.md.
//
//   pnpm resume:document                build, render, assert one page
//   pnpm resume:document --skip-build   reuse an existing dist/
//   pnpm resume:document:private        the local-only full-contact variant
//
// The private variant adds the contact facts the public document deliberately
// omits, reading them from a file outside this repository — by default
// ~/.config/hefker.dev/resume-private-contact.yaml, overridable with
// RESUME_PRIVATE_CONTACT. It renders through the same route into .private/,
// which is gitignored, and nothing in CI can produce it. See
// src/data/resume-private-contact.ts.
//
// On a distro where Playwright's bundled Chromium can't run (NixOS, say), set
// RESUME_DOCUMENT_BROWSER to a Chromium-family executable.

import { access, mkdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { PDFDocument } from "pdf-lib";
import { chromium } from "playwright";
import { build, preview } from "astro";

import {
  assertOutsideRepository,
  resolvePrivateContactPath,
} from "./resume-private-contact-path.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PRINT_ROUTE = "/resume/print/";

const args = process.argv.slice(2);
const isPrivate = args.includes("--private");

// The private render gets its own output tree so a phone number cannot end up
// in the dist/ that a `wrangler pages deploy` would upload, and its own
// document path so it cannot overwrite the published one.
const outPath = resolve(ROOT, isPrivate ? ".private/resume-full-contact.pdf" : "public/resume.pdf");
const outDir = resolve(ROOT, isPrivate ? ".private/dist" : "dist");

// Null for a public render. Handed to the build below as a compile-time
// constant rather than an environment variable: the print route would inherit
// an exported RESUME_PRIVATE_CONTACT from the surrounding shell, and the
// published document would quietly grow a phone number.
let contactPath = null;

if (isPrivate) {
  contactPath = resolvePrivateContactPath(process.env, homedir());

  // Before anything reads it: a source file inside the repository is one
  // `git add -f` from being published, which is the failure this whole variant
  // is shaped to prevent.
  try {
    assertOutsideRepository(contactPath, ROOT);
  } catch (error) {
    console.error(`✗ ${error.message}`);
    process.exit(1);
  }

  try {
    await access(contactPath);
  } catch {
    console.error(`✗ No private contact facts at ${contactPath}.`);
    console.error("  Create that file, or point RESUME_PRIVATE_CONTACT at one:");
    console.error("");
    console.error('    phone: "+1 555 555 0100"');
    console.error("    address:            # optional");
    console.error("      street: 1234 Example St");
    console.error('      postalCode: "77002"');
    console.error("");
    console.error("  It must live outside this repository — the build refuses to read one inside.");
    process.exit(1);
  }
}

// --skip-build is for iterating on the renderer against an existing dist/. It
// is meaningless for the private variant, whose whole point is a build that
// bakes in different contact facts.
if (!args.includes("--skip-build") || isPrivate) {
  await build({
    root: ROOT,
    outDir,
    logLevel: "warn",
    // Overrides the null in astro.config.mjs, and only for this render.
    vite: { define: { __RESUME_PRIVATE_CONTACT__: JSON.stringify(contactPath) } },
  });
}

const server = await preview({ root: ROOT, outDir, logLevel: "warn" });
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
  // The private variant is held to the same budget — an extra contact fact
  // that pushes it to two pages is a document that can't be sent either.
  console.error(`✗ ${outPath} is ${pages} pages. The resume document is one page.`);
  process.exit(1);
}

console.log(`✓ ${outPath} — 1 page`);
