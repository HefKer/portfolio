import { describe, expect, it } from "vitest";
import {
  formatCredential,
  formatKeywords,
  formatSpokenLanguage,
  formatLocation,
  formatMonth,
  formatProfileUrl,
  formatScore,
  formatEducationSpan,
  formatSpan,
  joinFacts,
} from "./resume-format";

describe("formatMonth", () => {
  it("renders a YYYY-MM string as an abbreviated month and year", () => {
    expect(formatMonth("2025-05")).toBe("May 2025");
  });

  it("does not shift the month across a timezone boundary", () => {
    expect(formatMonth("2025-01")).toBe("Jan 2025");
    expect(formatMonth("2025-12")).toBe("Dec 2025");
  });
});

describe("formatSpan", () => {
  it("joins a closed span with an en dash", () => {
    expect(formatSpan("2024-06", "2025-05")).toBe("Jun 2024 – May 2025");
  });

  it("renders a null endDate as Present rather than storing it", () => {
    expect(formatSpan("2025-05", null)).toBe("May 2025 – Present");
  });
});

describe("formatLocation", () => {
  it("joins city and region", () => {
    expect(formatLocation({ city: "Houston", region: "TX" })).toBe("Houston, TX");
  });
});

describe("formatProfileUrl", () => {
  it("drops the scheme so the printed document reads as text", () => {
    expect(formatProfileUrl("https://github.com/HefKer")).toBe("github.com/HefKer");
  });

  it("drops a leading www. and a trailing slash", () => {
    expect(formatProfileUrl("https://www.linkedin.com/in/nelson-j-aviles/")).toBe(
      "linkedin.com/in/nelson-j-aviles",
    );
  });

  it("leaves a bare host alone", () => {
    expect(formatProfileUrl("https://hefker.dev")).toBe("hefker.dev");
  });
});

describe("formatCredential", () => {
  it("renders the credential, then the field", () => {
    expect(
      formatCredential({ studyType: "Associate of Science", area: "Computer Science" }),
    ).toBe("Associate of Science, Computer Science");
  });
});

describe("formatScore", () => {
  it("labels a score so the two surfaces cannot word it differently", () => {
    expect(formatScore("4.0")).toBe("GPA 4.0");
  });

  it("renders nothing when there is no score", () => {
    expect(formatScore(undefined)).toBeUndefined();
  });
});

describe("joinFacts", () => {
  it("separates facts the one way both surfaces separate them", () => {
    expect(joinFacts("Aug 2024 – Present", "GPA 4.0")).toBe("Aug 2024 – Present · GPA 4.0");
  });

  it("drops a fact that isn't there rather than leaving a dangling separator", () => {
    expect(joinFacts("Aug 2024 – Present", undefined)).toBe("Aug 2024 – Present");
  });
});

describe("formatEducationSpan", () => {
  it("renders a finished credential as a plain span", () => {
    expect(formatEducationSpan("2024-09", "2026-12", undefined)).toBe(
      "Sep 2024 – Dec 2026",
    );
  });

  it("marks an unfinished credential's end date as expected", () => {
    // Without the word, an in-progress degree reads as already conferred.
    expect(formatEducationSpan("2024-09", null, "2026-12")).toBe(
      "Sep 2024 – Expected Dec 2026",
    );
  });

  it("falls back to Present when no end is known at all", () => {
    expect(formatEducationSpan("2024-09", null, undefined)).toBe(
      "Sep 2024 – Present",
    );
  });
});

describe("formatKeywords", () => {
  it("runs a category's keywords together as one line", () => {
    // One string, not a list the markup joins: the page and the document must
    // not be able to punctuate the same category differently.
    expect(formatKeywords(["Python", "C"])).toBe("Python, C");
  });
});

describe("formatSpokenLanguage", () => {
  it("states the language and how well it is spoken", () => {
    expect(formatSpokenLanguage({ language: "Spanish", fluency: "Native" })).toBe(
      "Spanish — Native",
    );
  });
});
