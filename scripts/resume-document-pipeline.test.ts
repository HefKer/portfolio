// Guards on the shape of the resume document pipeline, not on its output.
//
// The pipeline's two promises are structural, so they rot silently: that
// pushing any input to the document regenerates it, and that nothing in the
// Cloudflare Pages build path can reach Playwright. Neither is visible from
// the code that renders the document. See docs/adr/0001-resume-pdf-pipeline.md.
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const read = (path: string) => readFileSync(resolve(ROOT, path), "utf8");

/** Everything the private variant produces lands here, and nowhere else. */
const PRIVATE_OUTPUT_DIR = ".private";

const workflow = parse(read(".github/workflows/resume-document.yml"));
const packageJson = JSON.parse(read("package.json"));

const workflowDir = resolve(ROOT, ".github/workflows");
const workflowFiles = readdirSync(workflowDir).filter((name) => /\.ya?ml$/.test(name));

// Every file that changes what the rendered document looks like. A push
// touching any of these has to regenerate it.
const DOCUMENT_INPUTS = [
  "src/data/resume.yaml",
  "src/data/resume.ts",
  "src/data/resume-schema.ts",
  "src/data/resume-format.ts",
  // Renders the contact line of the public document too, not just the private
  // variant's.
  "src/data/resume-private-contact.ts",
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


describe("the private full-contact variant", () => {
  const gitignore = read(".gitignore");
  const generator = read("scripts/generate-resume-document.mjs");

  it("has a single command that produces it", () => {
    expect(packageJson.scripts).toHaveProperty("resume:document:private");
  });

  it("writes into a gitignored output directory", () => {
    expect(packageJson.scripts["resume:document:private"]).toMatch(/--private/);
    expect(generator).toContain(PRIVATE_OUTPUT_DIR);
    expect(
      gitignore.split("\n").some((line) => line.trim() === `${PRIVATE_OUTPUT_DIR}/`),
    ).toBe(true);
  });

  it("keeps the private build out of the published dist", () => {
    // A private render into dist/ would leave a phone number in whatever the
    // next `wrangler pages deploy` uploaded.
    expect(generator).toMatch(new RegExp(`${PRIVATE_OUTPUT_DIR}/dist`));
  });

  it("never writes the variant to the public document path", () => {
    expect(generator).not.toMatch(new RegExp(`public/[a-z-]*(private|full)`, "i"));
  });

  it.each(workflowFiles)("has no path to the variant in %s", (name) => {
    const source = readFileSync(resolve(workflowDir, name), "utf8");
    // Not a policy: nothing in CI has the private source file, but a workflow
    // that tried would be a bug worth failing on before it runs.
    expect(source).not.toMatch(/--private|resume:document:private|RESUME_PRIVATE_CONTACT/);
    expect(source).not.toContain(PRIVATE_OUTPUT_DIR);
  });

  it("does not let the site build reach the private source", () => {
    expect(packageJson.scripts.build).not.toMatch(/RESUME_PRIVATE_CONTACT|--private/);
  });

  it("reaches the print route through a compile-time constant, not the environment", () => {
    // The print route is shared between the two documents. If the path were an
    // environment variable it would be inherited from whatever shell ran
    // `pnpm build`, and an exported RESUME_PRIVATE_CONTACT would put a phone
    // number in the published document.
    expect(read("src/pages/resume/print.astro")).toContain(
      "loadPrivateContact(__RESUME_PRIVATE_CONTACT__)",
    );
    expect(read("src/data/resume-private-contact.ts")).not.toMatch(/process\.env/);
    expect(read("src/pages/resume/print.astro")).not.toMatch(/process\.env/);
  });

  it("defaults that constant to null for every build but the generator's", () => {
    expect(read("astro.config.mjs")).toMatch(/__RESUME_PRIVATE_CONTACT__: 'null'/);
    expect(generator).toMatch(/define: \{ __RESUME_PRIVATE_CONTACT__/);
  });

  it("refuses a source file inside the repository", () => {
    // The whole design: a gitignored file in the tree is one `git add -f` from
    // being published, so the generator will not read one.
    expect(generator).toContain("assertOutsideRepository");
  });
});
