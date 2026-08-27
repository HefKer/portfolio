import { parse as parseYaml } from "yaml";
import { z } from "zod";

/**
 * The schema is ours, not JSON Resume's — that spec has no required fields, so
 * its validator would catch none of our typos. We borrow only its field names.
 *
 * Every object is strict: an unknown key is an error, not a silently dropped
 * one. That is what keeps `phone`, `streetAddress`, and `postalCode` out. The
 * resume document lives at a permanent, scrapeable public URL, and a field that
 * can't be added can't be added by accident.
 */

/** `YYYY-MM`. Never a Date: a resume states a month, not an instant. */
const yearMonth = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "expected a YYYY-MM date, e.g. 2025-05");

const profileSchema = z.strictObject({
  network: z.string().min(1),
  url: z.url(),
});

const basicsSchema = z.strictObject({
  name: z.string().min(1),
  label: z.string().min(1).max(80),
  /** City and region only — deliberately not a mailing address. */
  location: z.strictObject({
    city: z.string().min(1),
    region: z.string().min(1),
  }),
  email: z.email(),
  profiles: z.array(profileSchema).min(1),
});

const positionSchema = z.strictObject({
  /** The organization. `position` is the title held there. */
  name: z.string().min(1),
  position: z.string().min(1),
  startDate: yearMonth,
  /** `null` means current. "Present" is rendered, never stored. */
  endDate: yearMonth.nullable(),
  highlights: z.array(z.string().min(1).max(300)).min(1),
});

export const resumeSchema = z.strictObject({
  basics: basicsSchema,
  /**
   * Capped so it can't creep into a paragraph. A summary that needs more than
   * this is competing with the positions underneath it.
   */
  summary: z.string().min(1).max(400),
  work: z.array(positionSchema).min(1),
});

export type Resume = z.infer<typeof resumeSchema>;
export type Position = z.infer<typeof positionSchema>;
export type Basics = z.infer<typeof basicsSchema>;

/**
 * Throws on malformed source. Deliberately no try/catch and no fallback: a
 * resume that silently ships with a section missing is worse than a deploy
 * that doesn't happen.
 */
export function parseResume(source: string): Resume {
  return resumeSchema.parse(parseYaml(source));
}
