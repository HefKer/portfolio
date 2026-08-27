// The private variant's whole job is to be impossible to publish, so these
// guard the boundary rather than the formatting: what the schema accepts, where
// the source file is allowed to live, and that the variant differs from the
// public document in the contact line and nowhere else.
import { describe, expect, it } from "vitest";

import {
  formatContactFacts,
  loadPrivateContact,
  parsePrivateContact,
} from "./resume-private-contact";
import type { Basics } from "./resume-schema";

const basics: Basics = {
  name: "Nelson Aviles",
  label: "Backend & full-stack developer",
  location: { city: "Houston", region: "TX" },
  email: "nelson@hefker.dev",
  profiles: [{ network: "GitHub", url: "https://github.com/HefKer" }],
};

describe("parsePrivateContact", () => {
  it("reads a phone number", () => {
    expect(parsePrivateContact("phone: '+1 713 555 0134'")).toEqual({
      phone: "+1 713 555 0134",
    });
  });

  it("reads an optional street address", () => {
    expect(
      parsePrivateContact(`
phone: "+1 713 555 0134"
address:
  street: 1234 Example St
  postalCode: "77002"
`),
    ).toEqual({
      phone: "+1 713 555 0134",
      address: { street: "1234 Example St", postalCode: "77002" },
    });
  });

  it("rejects an unknown key rather than dropping it", () => {
    expect(() => parsePrivateContact("phone: '1'\nemail: other@example.com")).toThrow();
  });

  it("rejects a source with no phone number", () => {
    expect(() => parsePrivateContact("address:\n  street: x\n  postalCode: y")).toThrow();
  });

  it("rejects a half-written address", () => {
    expect(() => parsePrivateContact("phone: '1'\naddress:\n  street: x")).toThrow();
  });
});

describe("formatContactFacts", () => {
  it("states city and region only when there is no private source", () => {
    expect(formatContactFacts(basics, null)).toEqual([
      "Houston, TX",
      "nelson@hefker.dev",
      "github.com/HefKer",
    ]);
  });

  it("adds the phone number after the location", () => {
    expect(formatContactFacts(basics, { phone: "+1 713 555 0134" })).toEqual([
      "Houston, TX",
      "+1 713 555 0134",
      "nelson@hefker.dev",
      "github.com/HefKer",
    ]);
  });

  it("expands the location into a mailing address when one is given", () => {
    expect(
      formatContactFacts(basics, {
        phone: "+1 713 555 0134",
        address: { street: "1234 Example St", postalCode: "77002" },
      }),
    ).toEqual([
      "1234 Example St, Houston, TX 77002",
      "+1 713 555 0134",
      "nelson@hefker.dev",
      "github.com/HefKer",
    ]);
  });

  it("changes nothing but the contact facts", () => {
    const publicFacts = formatContactFacts(basics, null);
    const privateFacts = formatContactFacts(basics, { phone: "+1 713 555 0134" });
    // Same facts, same order, one insertion — the rest of the document reads
    // from the same YAML either way.
    expect(privateFacts.filter((fact) => fact !== "+1 713 555 0134")).toEqual(publicFacts);
  });
});

describe("loadPrivateContact", () => {
  it("returns null when no path was baked into the build", () => {
    // Every ordinary build, Cloudflare's included, takes this branch — and it
    // never touches the filesystem.
    expect(loadPrivateContact(null)).toBeNull();
  });

  it("refuses a relative path", () => {
    // The generator only ever hands over an absolute path it has already
    // checked. A relative one came from somewhere else.
    expect(() => loadPrivateContact("contact.yaml")).toThrow(/absolute/);
  });

  it("does not fall back to the environment", () => {
    // The point of the compile-time constant: an exported
    // RESUME_PRIVATE_CONTACT must not be able to reach the published document.
    process.env.RESUME_PRIVATE_CONTACT = "/etc/passwd";
    try {
      expect(loadPrivateContact(null)).toBeNull();
    } finally {
      delete process.env.RESUME_PRIVATE_CONTACT;
    }
  });
});
