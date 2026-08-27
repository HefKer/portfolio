// The JSON-LD is a third rendering of the resume, aimed at a machine reader.
// These tests hold it to the same promise the page and the document make: it
// says what the source says, and it says nothing the source withholds.
import { describe, expect, it } from "vitest";
import { personJsonLd, serializeJsonLd } from "./resume-json-ld";
import { resume } from "./resume";
import { parseResume } from "./resume-schema";

const SITE = "https://hefker.dev/";
const person = personJsonLd(resume);

/**
 * A minimal resume whose one credential is spelled by the caller — the only
 * axis these tests vary. Written as source rather than as a `Resume` literal so
 * it goes through the same schema the real resume does: a fixture the schema
 * would reject is a fixture that proves nothing.
 */
const sourceWithCredential = (credentialDates: string) => `
basics:
  name: Ada Lovelace
  label: Analyst
  location:
    city: London
    region: England
  email: ada@example.com
  profiles:
    - network: Website
      url: https://example.com
summary: Notes on the Analytical Engine.
work: []
leadership:
  - name: Analytical Society
    position: Correspondent
    startDate: "1842-01"
    endDate: null
    highlights:
      - Translated and annotated a memoir on the Engine.
education:
  - institution: Somewhere College
    area: Mathematics
    studyType: Bachelor of Science
    startDate: "1840-01"
${credentialDates}
skills: []
projects: []
awards: []
languages: []
`;

const conferred = parseResume(sourceWithCredential(`    endDate: "1845-01"`));
const inProgress = parseResume(
  sourceWithCredential(`    endDate: null\n    expectedEndDate: "1845-01"`),
);

describe("the Person block", () => {
  it("is a schema.org Person", () => {
    expect(person["@context"]).toBe("https://schema.org");
    expect(person["@type"]).toBe("Person");
  });

  it("states the name, title, and summary from the source", () => {
    expect(person.name).toBe(resume.basics.name);
    expect(person.jobTitle).toBe(resume.basics.label);
    expect(person.description).toBe(resume.summary);
    expect(person.email).toBe(resume.basics.email);
  });

  it("lists every profile as sameAs", () => {
    expect(person.sameAs).toEqual(resume.basics.profiles.map((profile) => profile.url));
  });

  it("does not restate the site itself as a profile", () => {
    // `url` and `sameAs` naming the same page in two spellings — one with a
    // trailing slash, one without — reads to a crawler as two resources.
    const withSite = personJsonLd(resume, { url: SITE });
    expect(withSite.url).toBe(SITE);
    expect(withSite.sameAs).not.toContain("https://hefker.dev");
    expect(withSite.sameAs.length).toBe(resume.basics.profiles.length - 1);
  });

  it("carries a url only when the site is known at build time", () => {
    expect(person).not.toHaveProperty("url");
  });

  it("flattens every skill keyword into knowsAbout", () => {
    expect(person.knowsAbout).toEqual(resume.skills.flatMap((category) => category.keywords));
  });

  it("states locality and region, and no street address", () => {
    expect(person.address).toEqual({
      "@type": "PostalAddress",
      addressLocality: resume.basics.location.city,
      addressRegion: resume.basics.location.region,
    });
  });
});

describe("education", () => {
  const school = { "@type": "EducationalOrganization", name: "Somewhere College" };

  it("calls a finished credential's institution alumniOf, and states what it conferred", () => {
    const graduate = personJsonLd(conferred);
    expect(graduate.alumniOf).toEqual([school]);
    expect(graduate.hasCredential).toEqual([
      {
        "@type": "EducationalOccupationalCredential",
        name: "Bachelor of Science, Mathematics",
        recognizedBy: school,
      },
    ]);
    expect(graduate).not.toHaveProperty("affiliation");
  });

  it("calls an unfinished one an affiliation, and claims no credential from it", () => {
    // A student is not an alumnus, and an expected credential is an intention.
    // The institution is still stated — under the property that is true.
    const student = personJsonLd(inProgress);
    expect(student.affiliation).toEqual([school]);
    expect(student).not.toHaveProperty("alumniOf");
    expect(student).not.toHaveProperty("hasCredential");
  });

  it("names every institution in the real resume, whichever property it lands under", () => {
    const institutions = [...(person.affiliation ?? []), ...(person.alumniOf ?? [])].map(
      (entry) => entry.name,
    );
    expect(institutions.sort()).toEqual(resume.education.map((e) => e.institution).sort());
  });
});

describe("what the block must never carry", () => {
  const serialized = serializeJsonLd(personJsonLd(resume, { url: SITE }));

  it.each(["telephone", "streetAddress", "postalCode", "faxNumber"])("emits no %s", (field) => {
    expect(serialized).not.toContain(field);
  });

  it("emits nothing that reads as a phone number", () => {
    expect(serialized).not.toMatch(/\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/);
  });
});

describe("serialization", () => {
  it("round-trips through JSON.parse", () => {
    expect(JSON.parse(serializeJsonLd(person))).toEqual(person);
  });

  it("escapes `<` so a value can't close the script tag it lives in", () => {
    const escaped = serializeJsonLd({ note: "</script><script>alert(1)</script>" });
    expect(escaped).not.toContain("<");
    expect(JSON.parse(escaped).note).toBe("</script><script>alert(1)</script>");
  });
});
