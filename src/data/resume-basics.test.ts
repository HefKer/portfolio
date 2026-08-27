import { describe, expect, it } from "vitest";
import type { Basics } from "./resume-schema";
import { profileUrl } from "./resume-basics";

const basics: Basics = {
  name: "Nelson Aviles",
  label: "Backend & full-stack developer",
  location: { city: "Houston", region: "TX" },
  email: "nelson@hefker.dev",
  profiles: [
    { network: "GitHub", url: "https://github.com/HefKer" },
    { network: "LinkedIn", url: "https://www.linkedin.com/in/nelson-j-aviles/" },
  ],
};

describe("profileUrl", () => {
  it("returns the URL of the named profile", () => {
    expect(profileUrl(basics, "GitHub")).toBe("https://github.com/HefKer");
    expect(profileUrl(basics, "LinkedIn")).toBe(
      "https://www.linkedin.com/in/nelson-j-aviles/",
    );
  });

  /**
   * The alternative is a link rendered with `href="undefined"`, which looks
   * fine in review and 404s for a reader. The build is the right place to
   * find out that a profile the site links was renamed or removed.
   */
  it("throws when no profile carries that network", () => {
    expect(() => profileUrl(basics, "Mastodon")).toThrow(/Mastodon/);
  });

  it("matches the network exactly, case included", () => {
    expect(() => profileUrl(basics, "github")).toThrow();
  });
});
