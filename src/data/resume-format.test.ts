import { describe, expect, it } from "vitest";
import {
  formatLocation,
  formatMonth,
  formatProfileUrl,
  formatSpan,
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
