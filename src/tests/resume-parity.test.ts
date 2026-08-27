// The page and the document must never say different things.
//
// They cannot share components — the print route deliberately loads no
// Tailwind and no theme, so it has its own markup — which is exactly what
// makes the promise easy to break. The guard is to render both routes for
// real and check that every string the source says is present in both.
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";
import { resume } from "../data/resume";
import {
  formatCredential,
  formatKeywords,
  formatSpokenLanguage,
  formatMonth,
  formatEducationSpan,
  formatProfileUrl,
  formatScore,
  joinFacts,
  formatSpan,
} from "../data/resume-format";
import Page from "../pages/resume.astro";
import PrintRoute from "../pages/resume/print.astro";

/** Rendered HTML as a reader sees it: no tags, no entities, one space between words. */
const asText = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&#8217;|&rsquo;/g, "’")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

let pageHtml: string;
let printHtml: string;
let page: string;
let printRoute: string;

beforeAll(async () => {
  // The container has no `site` of its own — it is not among the keys its
  // manifest builder accepts — so Astro.site is undefined here and Base.astro
  // omits the tags that need an absolute URL. Nothing to configure.
  const container = await AstroContainer.create();
  pageHtml = await container.renderToString(Page);
  page = asText(pageHtml);
  printHtml = await container.renderToString(PrintRoute);
  printRoute = asText(printHtml);
});

/** The page's one JSON-LD block, tag and all. Its contents are tested in structured-data.test.ts. */
const JSON_LD_BLOCK = /<script[^>]*application\/ld\+json[\s\S]*?<\/script>/;

/** Collapsed the same way the rendered text is, so a wrapped YAML line matches. */
const shared = (value: string) => value.replace(/\s+/g, " ").trim();

const positions = [...resume.work, ...resume.leadership];

describe("shared resume text", () => {
  it("renders the summary on both surfaces", () => {
    expect(page).toContain(shared(resume.summary));
    expect(printRoute).toContain(shared(resume.summary));
  });

  it.each(positions.map((p) => [p.position, p]))(
    "renders the %s position on both surfaces",
    (_title, position) => {
      for (const surface of [page, printRoute]) {
        expect(surface).toContain(shared(position.name));
        expect(surface).toContain(shared(position.position));
        expect(surface).toContain(formatSpan(position.startDate, position.endDate));
      }
    },
  );

  it.each(positions.flatMap((p) => p.highlights))(
    "renders the highlight %s on both surfaces",
    (highlight) => {
      expect(page).toContain(shared(highlight));
      expect(printRoute).toContain(shared(highlight));
    },
  );

  it.each(resume.education.map((e) => [e.institution, e]))(
    "renders the %s education entry on both surfaces",
    (_institution, entry) => {
      for (const surface of [page, printRoute]) {
        expect(surface).toContain(shared(entry.institution));
        expect(surface).toContain(formatCredential(entry));
        expect(surface).toContain(
          formatEducationSpan(entry.startDate, entry.endDate, entry.expectedEndDate),
        );
        if (entry.score) expect(surface).toContain(formatScore(entry.score)!);
      }
    },
  );

  it.each(resume.skills.map((skill) => [skill.name, skill] as const))(
    "renders the %s skill category on both surfaces",
    (_name, skill) => {
      for (const surface of [page, printRoute]) {
        expect(surface).toContain(skill.name);
        expect(surface).toContain(formatKeywords(skill.keywords));
      }
    },
  );

  it.each(resume.projects.map((project) => [project.name, project] as const))(
    "renders the %s project on both surfaces",
    (_name, project) => {
      for (const surface of [page, printRoute]) {
        expect(surface).toContain(shared(project.name));
        expect(surface).toContain(shared(project.description));
      }
      // The page links a project; the document, being paper, prints the URL.
      if (project.url) {
        expect(pageHtml).toContain(`href="${project.url}"`);
        expect(printRoute).toContain(formatProfileUrl(project.url));
      }
    },
  );

  it.each(resume.awards.map((award, index) => [`${award.title} ${award.date}`, index] as const))(
    "renders the %s award on both surfaces",
    (_label, index) => {
      const award = resume.awards[index];
      for (const surface of [page, printRoute]) {
        expect(surface).toContain(shared(award.title));
        // The joined string, not the two facts separately: a surface that
        // punctuates this line its own way still contains both halves, which
        // is how a divergence hides from a test that only looks for them.
        expect(surface).toContain(joinFacts(award.awarder, formatMonth(award.date)));
      }
    },
  );

  it.each([
    ["Experience", resume.work],
    ["Leadership", resume.leadership],
    ["Education", resume.education],
    ["Skills", resume.skills],
    ["Projects", resume.projects],
    ["Awards", resume.awards],
  ])("heads the %s section identically on both surfaces", (heading, entries) => {
    // A section with no entries renders on neither surface — that is how an
    // unwritten `work` stays out of the published document.
    const expected = entries.length > 0;
    expect(page.includes(heading as string)).toBe(expected);
    expect(printRoute.includes(heading as string)).toBe(expected);
  });
});

describe("the resume page", () => {
  it("collapses every position through <details>", () => {
    const opened = pageHtml.match(/<details[^>]*>/g) ?? [];
    expect(opened).toHaveLength(resume.work.length + resume.leadership.length);
  });

  it("opens every position by default", () => {
    // A closed position fails silently: a recruiter skims, sees no substance,
    // and leaves without you ever finding out. Collapse is for a reader who is
    // already oriented and wants to compare roles.
    for (const tag of pageHtml.match(/<details[^>]*>/g) ?? []) {
      expect(tag).toMatch(/\sopen\b/);
    }
  });

  it("needs no JavaScript to collapse a position", () => {
    // `<details>` is the whole mechanism. An executable script tag here would
    // mean someone reached for JS to do what the element already does. The
    // JSON-LD block below is data, not behaviour, so it is not counted.
    expect(pageHtml.replace(JSON_LD_BLOCK, "")).not.toMatch(/<script/i);
  });
});

describe("the print route", () => {
  it("expands every position — a document is read as paper", () => {
    expect(printHtml).not.toContain("<details");
  });

  it("renders one block per entry, all of them", () => {
    // Positions and credentials are articles; a project and an award are each
    // compacted to a single flowing line, which is what keeps the document to
    // one page. Counted together, nothing may go missing.
    const articles = printHtml.match(/<article/g) ?? [];
    expect(articles).toHaveLength(
      resume.work.length + resume.leadership.length + resume.education.length,
    );
    expect(printHtml.match(/class="project"/g) ?? []).toHaveLength(resume.projects.length);
    expect(printHtml.match(/class="award"/g) ?? []).toHaveLength(resume.awards.length);
  });
});

describe("spoken languages", () => {
  // The one section the page carries and the document does not. Whole sections,
  // never per-entry flags: coarse and visible is what keeps the two surfaces
  // from silently drifting apart. See .scratch/resume/PRD.md.
  it("renders on the page", () => {
    expect(page).toContain("Languages");
    for (const language of resume.languages) {
      expect(page).toContain(formatSpokenLanguage(language));
    }
  });

  it("is left out of the document, where the line is not worth spending", () => {
    expect(printRoute).not.toContain("Languages");
    for (const language of resume.languages) {
      expect(printRoute).not.toContain(formatSpokenLanguage(language));
    }
  });
});

