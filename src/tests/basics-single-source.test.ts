// Email address and social profile URLs live in `basics` and nowhere else.
//
// The way this promise breaks is not a bad refactor — it is someone adding a
// second copy months from now, in a component that has no reason to import the
// resume. So the guard reads the rendering source and fails on the literal,
// rather than checking that today's call sites still work.
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { resume } from "../data/resume";
import { profileUrl } from "../data/resume-basics";
import Home from "../pages/index.astro";

/**
 * Everything that renders or generates output. `src/data` is excluded because
 * that is the source; `astro.config.mjs` is excluded because the site URL it
 * states is the one fact stated twice on purpose — see site-url-parity.test.ts.
 */
const root = fileURLToPath(new URL("../..", import.meta.url));
const SCANNED_DIRS = ["src/components", "src/layouts", "src/pages", "scripts"];

function* scannedFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) yield* scannedFiles(path);
    else if (/\.(astro|ts|mjs)$/.test(entry.name) && !entry.name.endsWith(".test.ts")) yield path;
  }
}

/**
 * The fact as a literal, but not as a prefix: the landing page legitimately
 * links `github.com/HefKer/nixos-config`, which is a repository and not the
 * profile URL that happens to spell its opening.
 */
const asLiteral = (fact: string) =>
  new RegExp(`${fact.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w./-])`);

const facts = [
  ["the email address", resume.basics.email],
  ...resume.basics.profiles.map((profile) => [`the ${profile.network} URL`, profile.url] as const),
] as const;

const files = SCANNED_DIRS.flatMap((dir) => [...scannedFiles(`${root}${dir}`)]);

describe("a contact fact", () => {
  // A scan that silently found nothing would pass every assertion below it.
  it("is looked for in the files that render one", () => {
    expect(files.map((file) => file.slice(root.length))).toEqual(
      expect.arrayContaining([
        "src/components/Hero.astro",
        "src/components/Contact.astro",
        "src/layouts/Base.astro",
        "scripts/generate-resume-document.mjs",
      ]),
    );
  });

  it.each(facts)("has no second copy: %s", (_name, fact) => {
    const offenders = files
      .filter((file) => asLiteral(fact).test(readFileSync(file, "utf8")))
      .map((file) => file.slice(root.length));
    // Read it from src/data/resume.ts instead — see src/data/resume-basics.ts.
    expect(offenders).toEqual([]);
  });
});

describe("the landing page", () => {
  it("still publishes every contact fact the resume states", async () => {
    const html = await (await AstroContainer.create()).renderToString(Home);

    expect(html).toContain(`mailto:${resume.basics.email}`);
    expect(html).toContain(profileUrl(resume.basics, "GitHub"));
    expect(html).toContain(profileUrl(resume.basics, "LinkedIn"));
  });
});
