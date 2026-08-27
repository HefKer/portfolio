// Guards on the shape of the resume document pipeline, not on its output.
//
// The pipeline's two promises are structural, so they rot silently: that
// pushing any input to the document regenerates it, and that nothing in the
// Cloudflare Pages build path can reach Playwright. Neither is visible from
// the code that renders the document. See docs/adr/0001-resume-pdf-pipeline.md.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const read = (path: string) => readFileSync(resolve(ROOT, path), "utf8");

const workflow = parse(read(".github/workflows/resume-document.yml"));
const packageJson = JSON.parse(read("package.json"));

// Every file that changes what the rendered document looks like. A push
// touching any of these has to regenerate it.
const DOCUMENT_INPUTS = [
  "src/data/resume.yaml",
  "src/data/resume.ts",
  "src/data/resume-schema.ts",
  "src/data/resume-format.ts",
  "src/pages/resume/print.astro",
  "src/components/resume/PrintPositionSection.astro",
  "src/components/resume/PrintEducationSection.astro",
  "src/components/resume/PrintSkillSection.astro",
  "src/components/resume/PrintProjectSection.astro",
  "src/components/resume/PrintAwardSection.astro",
  "src/styles/resume-print.css",
  "scripts/generate-resume-document.mjs",
  ".github/workflows/resume-document.yml",
];

/** Matches a path against a gitignore-style glob, the subset Actions uses. */
const matchesGlob = (glob: string, path: string) => {
  const pattern = glob
    .split(/(\*\*\/|\*\*|\*|\?)/)
    .map((part) => {
      if (part === "**/") return "(?:[^/]+/)*";
      if (part === "**") return ".*";
      if (part === "*") return "[^/]*";
      if (part === "?") return "[^/]";
      return part.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    })
    .join("");
  return new RegExp(`^${pattern}$`).test(path);
};

describe("matchesGlob", () => {
  it("matches a literal path", () => {
    expect(matchesGlob("src/data/resume.yaml", "src/data/resume.yaml")).toBe(true);
  });

  it("does not let a single star cross a directory boundary", () => {
    expect(matchesGlob("src/*.css", "src/styles/resume-print.css")).toBe(false);
    expect(matchesGlob("src/**/*.css", "src/styles/resume-print.css")).toBe(true);
  });
});

describe("the resume document workflow", () => {
  // `on:` is YAML 1.1 true, which the yaml package parses as the boolean key.
  const triggers = workflow.on ?? workflow[true as unknown as string];

  it("runs on push", () => {
    expect(triggers).toHaveProperty("push");
  });

  it.each(DOCUMENT_INPUTS)("regenerates the document when %s changes", (input) => {
    expect(triggers.push.paths.some((glob: string) => matchesGlob(glob, input))).toBe(true);
  });

  it("does not run on pushes that cannot change the document", () => {
    const unrelated = [
      "src/components/Hero.astro",
      "README.md",
      "src/styles/global.css",
      // The page twins of the print components. Same directory, no effect on
      // the document.
      "src/components/resume/PositionSection.astro",
      "src/components/resume/EducationSection.astro",
      "src/components/resume/SkillSection.astro",
      "src/components/resume/ProjectSection.astro",
      "src/components/resume/AwardSection.astro",
      // Spoken languages have no print twin at all: the section is page-only.
      "src/components/resume/SpokenLanguageSection.astro",
    ];
    for (const path of unrelated) {
      expect(triggers.push.paths.some((glob: string) => matchesGlob(glob, path))).toBe(false);
    }
  });

  const steps = Object.values(workflow.jobs).flatMap((job: any) => job.steps);
  const script = steps.map((step: any) => step.run ?? "").join("\n");

  it("renders the document with the one-page assertion in the loop", () => {
    // The generator exits non-zero on a two-page document; running it
    // unguarded is what turns resume bloat into a failed check.
    expect(script).toMatch(/pnpm (run )?resume:document/);
  });

  it("commits the regenerated document back to the branch", () => {
    expect(script).toContain("public/resume.pdf");
    expect(script).toMatch(/git commit/);
  });

  it("commits only when the document actually changed", () => {
    expect(script).toMatch(/git diff --quiet/);
  });

  it("installs a browser for Playwright", () => {
    expect(script).toMatch(/playwright install/);
  });
});

describe("the Cloudflare Pages build path", () => {
  it("never invokes the document generator", () => {
    expect(packageJson.scripts.build).not.toMatch(/resume:document|playwright/);
  });

  it("keeps the browser tooling out of runtime dependencies", () => {
    for (const name of ["playwright", "pdf-lib"]) {
      expect(packageJson.dependencies).not.toHaveProperty(name);
      expect(packageJson.devDependencies).toHaveProperty(name);
    }
  });
});

describe("the document URL", () => {
  it("is stable and unversioned across regenerations", () => {
    // A hashed or dated filename would break every application form the
    // previous URL was pasted into.
    expect(read("scripts/generate-resume-document.mjs")).toContain('"public/resume.pdf"');
    expect(read("src/pages/resume.astro")).toContain('href="/resume.pdf"');
  });
});
