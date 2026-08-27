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

/**
 * A credential, not a position: it has no highlights, because what was done
 * while enrolled belongs under a position or a project.
 */
const educationSchema = z
  .strictObject({
    institution: z.string().min(1),
    /** The field, e.g. `Computer Science`. */
    area: z.string().min(1),
    /** The credential, e.g. `Associate of Science`. */
    studyType: z.string().min(1),
    startDate: yearMonth,
    /** `null` means in progress; see `expectedEndDate`. */
    endDate: yearMonth.nullable(),
    /**
     * When the credential is expected, for one still in progress. Renders as
     * `Expected Dec 2026`. Never set alongside `endDate` — a credential has
     * either been conferred or has not.
     */
    expectedEndDate: yearMonth.optional(),
    /**
     * GPA — JSON Resume's name for it. A string, not a number: `4.0` in YAML is
     * the number 4, which renders as `4`. Optional; not every credential has a
     * score worth stating.
     */
    score: z.string().min(1).optional(),
  })
  .refine((education) => !(education.endDate && education.expectedEndDate), {
    message: "a credential has either ended or is expected to end, not both",
    path: ["expectedEndDate"],
  });

/**
 * A named category of keywords. The category is not decoration: it is what
 * lets the document group skills into two dense lines instead of eight.
 *
 * There is deliberately no proficiency field, and adding one is not a small
 * change: it is a claim no reader can check and every reader discounts. The
 * strict object below is what makes it impossible to add absentmindedly.
 */
const skillCategorySchema = z.strictObject({
  /** The category, e.g. `Technical`. */
  name: z.string().min(1),
  keywords: z.array(z.string().min(1)).min(1),
});

/**
 * An artifact built, distinct from the position under which it may have been
 * built. Organising an event is a position; the site built for it is a project.
 */
const projectSchema = z.strictObject({
  name: z.string().min(1),
  /**
   * One sentence. Capped because a project that needs a paragraph is competing
   * with the positions above it — and, unlike a position, it has no highlights
   * to put that paragraph in.
   */
  description: z.string().min(1).max(300),
  /** Where the artifact lives. Optional: not everything built is published. */
  url: z.url().optional(),
});

/**
 * A point-in-time recognition received. It has a `date` and no span — a
 * scholarship is awarded on a day, not held from one month to another. That is
 * the whole reason awards are not positions.
 */
const awardSchema = z.strictObject({
  title: z.string().min(1),
  date: yearMonth,
  /** Who conferred it. */
  awarder: z.string().min(1),
});

/**
 * A spoken language. `fluency` is free text — `Native`, `Professional` — and is
 * not the proficiency field that skills deliberately lack: a language with no
 * fluency stated says nothing at all, while a skill listed at all says enough.
 */
const spokenLanguageSchema = z.strictObject({
  language: z.string().min(1),
  fluency: z.string().min(1),
});

export const resumeSchema = z.strictObject({
  basics: basicsSchema,
  /**
   * Capped so it can't creep into a paragraph. A summary that needs more than
   * this is competing with the positions underneath it.
   */
  summary: z.string().min(1).max(400),
  /**
   * Paid positions. Same shape as `leadership`; paid is the only difference.
   *
   * May be empty, and that is the point: the document is regenerated and
   * committed on every push, so a `min(1)` here would force a placeholder row
   * to be *published* rather than merely drafted. An absent section is honest;
   * a fake employer at a permanent public URL is not.
   */
  work: z.array(positionSchema),
  /** Unpaid positions. Same shape as `work`, and rendered by the same component. */
  leadership: z.array(positionSchema).min(1),
  education: z.array(educationSchema).min(1),
  /**
   * The supporting sections. Every one is a required key that may hold an
   * empty array — present so there is one place to look for a section, and
   * emptiable so an unwritten one is absent from both surfaces rather than
   * rendered as a heading over nothing.
   */
  skills: z.array(skillCategorySchema),
  projects: z.array(projectSchema),
  awards: z.array(awardSchema),
  /** Spoken languages. Rendered on the page only — see src/pages/resume.astro. */
  languages: z.array(spokenLanguageSchema),
});

export type Resume = z.infer<typeof resumeSchema>;
export type Position = z.infer<typeof positionSchema>;
export type Basics = z.infer<typeof basicsSchema>;
export type Education = z.infer<typeof educationSchema>;
export type SkillCategory = z.infer<typeof skillCategorySchema>;
export type Project = z.infer<typeof projectSchema>;
export type Award = z.infer<typeof awardSchema>;
export type SpokenLanguage = z.infer<typeof spokenLanguageSchema>;

/**
 * Throws on malformed source. Deliberately no try/catch and no fallback: a
 * resume that silently ships with a section missing is worse than a deploy
 * that doesn't happen.
 */
export function parseResume(source: string): Resume {
  return resumeSchema.parse(parseYaml(source));
}
