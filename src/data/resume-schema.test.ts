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
  - name: Houston City College
    position: Vice President
    startDate: 2025-05
    endDate: null
    highlights:
      - Did a thing.
`;

const withExtraBasicsKey = (yaml: string, key: string, value: string) =>
  yaml.replace(`  email: nelson@hefker.dev`, `  email: nelson@hefker.dev\n  ${key}: ${value}`);

describe("parseResume", () => {
  it("accepts a minimal well-formed source", () => {
    const resume = parseResume(valid);
    expect(resume.basics.name).toBe("Nelson Aviles");
    expect(resume.basics.location).toEqual({ city: "Houston", region: "TX" });
    expect(resume.work).toHaveLength(1);
  });

  it("reads endDate: null as a current position", () => {
    expect(parseResume(valid).work[0].endDate).toBeNull();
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

  it("requires at least one position", () => {
    expect(() => parseResume(valid.replace(/work:[\s\S]*$/, "work: []\n"))).toThrow();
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
