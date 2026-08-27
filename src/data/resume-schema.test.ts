import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseResume } from "./resume-schema";

const valid = `
basics:
  name: Nelson Aviles
  label: Backend & full-stack developer
  location:
    city: Houston
    region: TX
  email: nelson@hefker.dev
  profiles:
    - network: GitHub
      url: https://github.com/HefKer
summary: >-
  A short summary.
work:
  - name: An employer
    position: An occupation
    startDate: 2023-01
    endDate: 2024-06
    highlights:
      - Did a paid thing.
leadership:
  - name: Houston City College
    position: Vice President
    startDate: 2025-05
    endDate: null
    highlights:
      - Did a thing.
education:
  - institution: Houston City College
    area: Computer Science
    studyType: Associate of Science
    startDate: 2024-08
    endDate: null
    score: "4.0"
skills:
  - name: Technical
    keywords:
      - FastAPI
      - SQLite
projects:
  - name: A built thing
    description: A thing that was built.
    url: https://github.com/HefKer/nixos-config
awards:
  - title: An honour
    date: 2024-12
    awarder: Houston City College
languages:
  - language: English
    fluency: Native
`;

/** Swaps a top-level section for other lines, or for nothing at all. */
const replaceSection = (yaml: string, section: string, replacement: string) => {
  const lines = yaml.split("\n");
  const start = lines.findIndex((line) => line.startsWith(`${section}:`));
  let end = start + 1;
  while (end < lines.length && /^\s/.test(lines[end])) end++;
  const kept = replacement === "" ? [] : [replacement];
  return [...lines.slice(0, start), ...kept, ...lines.slice(end)].join("\n");
};

// Section regexes are line-anchored on purpose: `network:` contains "work:",
// so an unanchored /work:/ rewrites the profiles block instead.
const withExtraBasicsKey = (yaml: string, key: string, value: string) =>
  yaml.replace(`  email: nelson@hefker.dev`, `  email: nelson@hefker.dev\n  ${key}: ${value}`);

describe("parseResume", () => {
  it("accepts a minimal well-formed source", () => {
    const resume = parseResume(valid);
    expect(resume.basics.name).toBe("Nelson Aviles");
    expect(resume.basics.location).toEqual({ city: "Houston", region: "TX" });
    expect(resume.work).toHaveLength(1);
    expect(resume.leadership).toHaveLength(1);
    expect(resume.education).toHaveLength(1);
  });

  it("reads leadership as the same shape as work", () => {
    // Paid or unpaid is the only difference; both render through one component,
    // so a field that exists on one and not the other would break that.
    const resume = parseResume(valid);
    expect(Object.keys(resume.leadership[0]).sort()).toEqual(
      Object.keys(resume.work[0]).sort(),
    );
  });

  it("reads a null education endDate as in progress", () => {
    expect(parseResume(valid).education[0].endDate).toBeNull();
  });

  it("reads an expected end date for a credential still in progress", () => {
    const withExpected = valid.replace(
      "    endDate: null\n    score:",
      '    endDate: null\n    expectedEndDate: "2026-12"\n    score:',
    );
    expect(parseResume(withExpected).education[0].expectedEndDate).toBe("2026-12");
  });

  it("rejects a credential that has both ended and is expected to end", () => {
    // One or the other. Both set is a contradiction, not a fallback.
    const both = valid.replace(
      "    endDate: null\n    score:",
      '    endDate: "2026-08"\n    expectedEndDate: "2026-12"\n    score:',
    );
    expect(() => parseResume(both)).toThrow();
  });

  it("keeps score optional — not every credential has one worth stating", () => {
    const resume = parseResume(valid.replace('    score: "4.0"\n', ""));
    expect(resume.education[0].score).toBeUndefined();
  });

  it("rejects an unknown key on an education entry", () => {
    expect(() =>
      parseResume(valid.replace("    area: Computer Science", "    area: Computer Science\n    courses: []")),
    ).toThrow();
  });

  it("requires at least one leadership position", () => {
    expect(() =>
      parseResume(replaceSection(valid, "leadership", "leadership: []")),
    ).toThrow();
  });

  it("requires at least one education entry", () => {
    expect(() => parseResume(replaceSection(valid, "education", "education: []"))).toThrow();
  });

  it("reads endDate: null as a current position", () => {
    expect(parseResume(valid).leadership[0].endDate).toBeNull();
    expect(parseResume(valid).work[0].endDate).toBe("2024-06");
  });

  it.each(["phone", "streetAddress", "postalCode"])(
    "rejects %s in basics — the document sits at a public URL",
    (field) => {
      expect(() => parseResume(withExtraBasicsKey(valid, field, "'nope'"))).toThrow();
    },
  );

  it("rejects any unknown key rather than silently dropping it", () => {
    expect(() => parseResume(withExtraBasicsKey(valid, "twitter", "'@nope'"))).toThrow();
  });

  it("rejects a summary that has crept into a paragraph", () => {
    const long = valid.replace("A short summary.", "word ".repeat(200));
    expect(() => parseResume(long)).toThrow();
  });

  it.each(["2025", "2025-13", "May 2025", "2025-05-01"])(
    "rejects %s as a date — dates are YYYY-MM strings",
    (date) => {
      expect(() => parseResume(valid.replace("2025-05", date))).toThrow();
    },
  );

  it("rejects a position with no highlights", () => {
    expect(() => parseResume(valid.replace("      - Did a thing.\n", ""))).toThrow();
  });

  it("throws on malformed YAML rather than returning a fallback", () => {
    expect(() => parseResume("basics: [unclosed")).toThrow();
  });

  it("accepts an empty work section rather than forcing a placeholder", () => {
    // The document is regenerated and committed on every push, so a required
    // paid position would be a fake employer published at a permanent URL.
    const resume = parseResume(replaceSection(valid, "work", "work: []"));
    expect(resume.work).toEqual([]);
  });
});

describe("the real source", () => {
  it("parses", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile(
      new URL("./resume.yaml", import.meta.url),
      "utf8",
    );
    expect(() => parseResume(source)).not.toThrow();
  });
});

describe("skills", () => {
  it("reads a category with its keywords", () => {
    const [skill] = parseResume(valid).skills;
    expect(skill.name).toBe("Technical");
    expect(skill.keywords).toEqual(["FastAPI", "SQLite"]);
  });

  it("rejects a proficiency level on a skill", () => {
    // Not rendered and not modelled, so the temptation cannot arise. The
    // strict object is what enforces it; this test is what keeps it enforced.
    expect(() =>
      parseResume(valid.replace("  - name: Technical", "  - name: Technical\n    level: Advanced")),
    ).toThrow();
  });

  it("declares no proficiency key anywhere in the schema", () => {
    const source = readFileSync(new URL("./resume-schema.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/^\s*(level|proficiency)\b/m);
  });

  it("rejects a category with no keywords", () => {
    // A named category holding nothing is a heading, not a skill.
    expect(() => parseResume(valid.replace("      - FastAPI\n      - SQLite\n", ""))).toThrow();
  });
});

describe("awards", () => {
  it("reads a point-in-time recognition", () => {
    const [award] = parseResume(valid).awards;
    expect(award).toEqual({
      title: "An honour",
      date: "2024-12",
      awarder: "Houston City College",
    });
  });

  it.each(["startDate", "endDate"])("rejects %s on an award — it has a date, never a span", (field) => {
    expect(() =>
      parseResume(valid.replace("    date: 2024-12", `    date: 2024-12\n    ${field}: 2024-09`)),
    ).toThrow();
  });

  it("rejects an award with no date", () => {
    expect(() => parseResume(valid.replace("    date: 2024-12\n", ""))).toThrow();
  });
});

describe("projects", () => {
  it("reads an artifact built", () => {
    const [project] = parseResume(valid).projects;
    expect(project.name).toBe("A built thing");
    expect(project.url).toBe("https://github.com/HefKer/nixos-config");
  });

  it("keeps the url optional — not every artifact built is published", () => {
    const source = valid.replace("    url: https://github.com/HefKer/nixos-config\n", "");
    expect(parseResume(source).projects[0].url).toBeUndefined();
  });

  it("rejects a url that is not one", () => {
    expect(() =>
      parseResume(valid.replace("https://github.com/HefKer/nixos-config", "HefKer/nixos-config")),
    ).toThrow();
  });

  it("rejects a description that has crept into a paragraph", () => {
    expect(() =>
      parseResume(valid.replace("A thing that was built.", "word ".repeat(100))),
    ).toThrow();
  });

  it("rejects highlights on a project — a project is an artifact, not a position", () => {
    expect(() =>
      parseResume(valid.replace("    description: A thing that was built.", "    description: A thing that was built.\n    highlights: []")),
    ).toThrow();
  });
});

describe("languages", () => {
  it("reads a spoken language and its fluency", () => {
    expect(parseResume(valid).languages).toEqual([
      { language: "English", fluency: "Native" },
    ]);
  });
});

describe("the supporting sections", () => {
  const sections = ["skills", "projects", "awards", "languages"] as const;

  it.each(sections)(
    "accepts an empty %s section rather than forcing a placeholder",
    (section) => {
      expect(parseResume(replaceSection(valid, section, `${section}: []`))[section]).toEqual([]);
    },
  );

  it.each(sections)(
    "requires the %s key, so every section has one place to look",
    (section) => {
      expect(() => parseResume(replaceSection(valid, section, ""))).toThrow();
    },
  );
});
