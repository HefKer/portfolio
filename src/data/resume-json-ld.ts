import type { Resume } from "./resume-schema";
import { formatCredential, formatProfileUrl } from "./resume-format";

/** An institution, named. The only thing about one a resume actually states. */
interface Organization {
  "@type": "EducationalOrganization";
  name: string;
}

/** What an institution has certified — never what it is expected to certify. */
interface Credential {
  "@type": "EducationalOccupationalCredential";
  name: string;
  recognizedBy: Organization;
}

/**
 * The subset of `schema.org/Person` this resume states. Written out rather than
 * left as a bag of unknowns so that adding a property is a decision made here,
 * in one place, next to the reasons for the properties already present.
 *
 * There is deliberately no `telephone` and no `streetAddress`, and the resume
 * schema has no field that could supply either.
 */
export interface PersonJsonLd {
  "@context": "https://schema.org";
  "@type": "Person";
  name: string;
  jobTitle: string;
  description: string;
  email: string;
  url?: string;
  address: {
    "@type": "PostalAddress";
    addressLocality: string;
    addressRegion: string;
  };
  sameAs: string[];
  knowsAbout: string[];
  affiliation?: Organization[];
  alumniOf?: Organization[];
  hasCredential?: Credential[];
}

const organization = (name: string): Organization => ({
  "@type": "EducationalOrganization",
  name,
});

/**
 * The resume as data, for a machine reader: `schema.org/Person`, derived from
 * the same source the page and the document are rendered from.
 *
 * It lives on the resume page and nowhere else. Structured data pays where the
 * reader is a crawler trying to learn who someone is; repeating it on every
 * page buys nothing and gives the facts another place to drift.
 *
 * The resume schema already refuses to hold a phone number or a street
 * address, so there is nothing here to leak. That is not an accident to rely
 * on quietly: structured data is more harvestable than prose, not less, which
 * is why the address below is built field by field rather than spread from
 * `location`. The email is stated because the page already publishes it as a
 * `mailto:` link — this makes an existing fact machine-readable, and is the
 * one contact detail that does.
 */
export function personJsonLd(resume: Resume, options: { url?: string } = {}): PersonJsonLd {
  const { basics, summary, education, skills } = resume;

  // Conferred or not is the whole distinction: it decides which property an
  // institution belongs under, not merely whether a credential is claimed.
  const conferred = education.filter((entry) => entry.endDate !== null);
  const enrolled = education.filter((entry) => entry.endDate === null);

  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: basics.name,
    jobTitle: basics.label,
    description: summary,
    email: basics.email,
    // Omitted rather than guessed when the build has no `site` — see Base.astro.
    ...(options.url ? { url: options.url } : {}),
    address: {
      "@type": "PostalAddress",
      addressLocality: basics.location.city,
      addressRegion: basics.location.region,
    },
    /**
     * The profiles, minus the one that *is* `url`. Compared with the site's
     * own URL loosely, because a trailing slash is the difference between one
     * identity and two: `url` and `sameAs` naming the same page in different
     * spellings reads to a crawler as two resources.
     */
    sameAs: basics.profiles
      .map((profile) => profile.url)
      .filter((url) => !options.url || formatProfileUrl(url) !== formatProfileUrl(options.url)),
    // Categories are a rendering device; a crawler wants the keywords flat.
    knowsAbout: skills.flatMap((category) => category.keywords),
    /**
     * Where someone is enrolled now, versus where they graduated from.
     * `alumniOf` is a claim about having finished, so a credential still in
     * progress belongs under `affiliation` instead — the institution is stated
     * either way, and neither statement is untrue.
     *
     * Absent, not empty, when there is nothing to say: an empty array in
     * structured data reads as a fact stated.
     */
    ...(enrolled.length > 0
      ? { affiliation: enrolled.map((entry) => organization(entry.institution)) }
      : {}),
    ...(conferred.length > 0
      ? {
          alumniOf: conferred.map((entry) => organization(entry.institution)),
          /** What is held. Only a conferred credential is one. */
          hasCredential: conferred.map((entry) => ({
            "@type": "EducationalOccupationalCredential" as const,
            name: formatCredential(entry),
            recognizedBy: organization(entry.institution),
          })),
        }
      : {}),
  };
}

/**
 * JSON for a `<script type="application/ld+json">` body. Astro does not escape
 * `set:html`, so `<` is escaped here: a highlight containing `</script>` would
 * otherwise close the tag it lives in. `<` is valid JSON and parses back
 * to `<`, so the data a crawler reads is unchanged.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
