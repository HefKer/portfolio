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
`;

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
      parseResume(valid.replace(/^leadership:[\s\S]*?(?=^education:)/m, "leadership: []\n")),
    ).toThrow();
  });

  it("requires at least one education entry", () => {
    expect(() => parseResume(valid.replace(/^education:[\s\S]*$/m, "education: []\n"))).toThrow();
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
    const resume = parseResume(valid.replace(/^work:[\s\S]*?(?=^leadership:)/m, "work: []\n"));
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
