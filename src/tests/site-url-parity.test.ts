// The site's own URL is stated twice, by necessity: Astro needs it in the
// config to build canonical and `og:url` tags, and the resume states it as a
// profile a reader can click. Neither can read the other at the point it is
// needed — a config that imported the resume would parse YAML to boot, and the
// resume would be stating a fact about the build rather than about Nelson.
//
// So the guard is that the two must agree. It lives in its own file because it
// is a claim about site metadata, not about basics being single-source.
import { describe, expect, it } from "vitest";
import config from "../../astro.config.mjs";
import { resume } from "../data/resume";
import { profileUrl } from "../data/resume-basics";

describe("site metadata", () => {
  it("names the same site URL the resume does", () => {
    expect(config.site).toBe(profileUrl(resume.basics, "Website"));
  });
});
