import { readFileSync } from "node:fs";
import { isAbsolute } from "node:path";

import { parse as parseYaml } from "yaml";
import { z } from "zod";

import { formatLocation, formatProfileUrl } from "./resume-format";
import type { Basics } from "./resume-schema";

/**
 * The contact facts the public document deliberately omits, for the local-only
 * variant that gets attached to an email.
 *
 * They live in a file *outside* this repository, read by absolute path at
 * generate time. Not a gitignored file inside it: a `.gitignore` line is
 * defeated by one `git add -f`, one careless edit, or one fresh clone where the
 * file gets recreated in the wrong place. A file that is not in the repository
 * cannot be committed by any git operation, including the ones nobody
 * anticipated. The generator refuses a path inside the repository before it
 * ever gets here — see scripts/resume-private-contact-path.mjs, which is where
 * that check can still see a real filesystem layout.
 *
 * The path arrives as `__RESUME_PRIVATE_CONTACT__`, a compile-time constant
 * that is null everywhere but a `--private` render — deliberately not an
 * environment variable, which the print route would inherit from whatever
 * shell ran `pnpm build`. See astro.config.mjs.
 */

const privateContactSchema = z.strictObject({
  /** Free text: a resume prints a phone number, it doesn't dial one. */
  phone: z.string().min(1),
  /**
   * The street half of a mailing address. Optional — a phone number is the
   * usual reason to want this variant at all. The public YAML holds the city
   * and region, and always will; this only completes them.
   */
  address: z
    .strictObject({
      street: z.string().min(1),
      postalCode: z.string().min(1),
    })
    .optional(),
});

export type PrivateContact = z.infer<typeof privateContactSchema>;

/** Throws on malformed source, the way the public resume does. */
export function parsePrivateContact(source: string): PrivateContact {
  return privateContactSchema.parse(parseYaml(source));
}

/**
 * The private facts, or null for an ordinary build. Given null there is no code
 * path that opens a file at all, which is what makes `pnpm build` incapable of
 * leaking a phone number rather than merely disinclined to.
 */
export function loadPrivateContact(path: string | null): PrivateContact | null {
  if (path === null) return null;
  if (!isAbsolute(path)) {
    // The generator hands over an absolute path it has already checked lies
    // outside the repository. A relative one would be resolved against
    // whatever directory the build happened to run in.
    throw new Error(`the private contact path must be absolute, not ${path}`);
  }
  return parsePrivateContact(readFileSync(path, "utf8"));
}

/**
 * The contact line, in the order both variants print it. It lives here rather
 * than beside its siblings in resume-format.ts because it is the one place the
 * two documents differ, and that difference belongs with the boundary it
 * crosses — resume-format.ts would have to import this module's type to hold
 * it.
 *
 * The public document passes null and gets exactly what it always got; the
 * private one gets the same facts with the phone inserted and the location
 * completed. This is the whole difference between the two documents.
 */
export function formatContactFacts(
  basics: Basics,
  privateContact: PrivateContact | null,
): string[] {
  const location = formatLocation(basics.location);
  const address = privateContact?.address;

  return [
    address ? `${address.street}, ${location} ${address.postalCode}` : location,
    ...(privateContact ? [privateContact.phone] : []),
    basics.email,
    ...basics.profiles.map((profile) => formatProfileUrl(profile.url)),
  ];
}
