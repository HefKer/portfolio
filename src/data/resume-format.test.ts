import { describe, expect, it } from "vitest";
import {
  formatCredential,
  formatLocation,
  formatMonth,
  formatProfileUrl,
  formatScore,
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
