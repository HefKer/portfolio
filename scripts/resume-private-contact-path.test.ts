// Where the private contact source is looked for. Kept honest here because the
// default path is the load-bearing part of the design: the facts live outside
// the repository, so no git operation can publish them.
import { describe, expect, it } from "vitest";

import {
  assertOutsideRepository,
  resolvePrivateContactPath,
} from "./resume-private-contact-path.mjs";

const home = "/home/someone";

describe("resolvePrivateContactPath", () => {
  it("defaults under ~/.config", () => {
    expect(resolvePrivateContactPath({}, home)).toBe(
      "/home/someone/.config/hefker.dev/resume-private-contact.yaml",
    );
  });

  it("honours XDG_CONFIG_HOME", () => {
    expect(resolvePrivateContactPath({ XDG_CONFIG_HOME: "/home/someone/cfg" }, home)).toBe(
      "/home/someone/cfg/hefker.dev/resume-private-contact.yaml",
    );
  });

  it("ignores a relative XDG_CONFIG_HOME, as the spec says to", () => {
    expect(resolvePrivateContactPath({ XDG_CONFIG_HOME: "cfg" }, home)).toBe(
      "/home/someone/.config/hefker.dev/resume-private-contact.yaml",
    );
  });

  it("lets RESUME_PRIVATE_CONTACT override everything", () => {
    expect(
      resolvePrivateContactPath(
        { XDG_CONFIG_HOME: "/home/someone/cfg", RESUME_PRIVATE_CONTACT: "/mnt/key/contact.yaml" },
        home,
      ),
    ).toBe("/mnt/key/contact.yaml");
  });

  it("resolves a relative override against the working directory, not the repository", () => {
    expect(resolvePrivateContactPath({ RESUME_PRIVATE_CONTACT: "contact.yaml" }, home)).toBe(
      `${process.cwd()}/contact.yaml`,
    );
  });
});

describe("assertOutsideRepository", () => {
  it("accepts a path outside the repository", () => {
    expect(() => assertOutsideRepository("/home/someone/.config/x.yaml", "/repo")).not.toThrow();
  });

  it("rejects a path inside the repository", () => {
    // A gitignored file inside the repo is one `git add -f` from being
    // published. Refusing to read it at all is what makes that impossible.
    expect(() => assertOutsideRepository("/repo/private/contact.yaml", "/repo")).toThrow(
      /outside the repository/,
    );
  });

  it("rejects the repository root itself", () => {
    expect(() => assertOutsideRepository("/repo", "/repo")).toThrow();
  });

  it("rejects a path that reaches back in through a relative segment", () => {
    expect(() => assertOutsideRepository("/repo/../repo/x.yaml", "/repo")).toThrow();
  });

  it("is not fooled by a sibling directory with the repository's name as a prefix", () => {
    expect(() => assertOutsideRepository("/repo-notes/x.yaml", "/repo")).not.toThrow();
  });
});
