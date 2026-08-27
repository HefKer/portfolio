const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

/**
 * `2025-05` -> `May 2025`. Split by hand rather than via `Date`: constructing a
 * Date from a partial ISO string parses as UTC midnight and renders as the
 * previous month west of Greenwich.
 */
export function formatMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split("-");
  return `${MONTHS[Number(month) - 1]} ${year}`;
}

/** A null end means the position is current; "Present" is rendered, never stored. */
export function formatSpan(startDate: string, endDate: string | null): string {
  return `${formatMonth(startDate)} – ${endDate ? formatMonth(endDate) : "Present"}`;
}

/** `Houston, TX` — the only location the resume states, by design. */
export function formatLocation(location: { city: string; region: string }): string {
  return `${location.city}, ${location.region}`;
}

/**
 * The span for a credential. An unfinished one has no `endDate` but may still
 * have an `expectedEndDate`, which renders as `Expected Dec 2026` — without the
 * word, an in-progress degree reads as already conferred.
 *
 * Deliberately not derived by comparing the end date against today's clock:
 * the document is a committed build artifact, and a span whose wording depends
 * on when it was rendered lets the page and the document drift apart.
 */
export function formatEducationSpan(
  startDate: string,
  endDate: string | null,
  expectedEndDate: string | undefined,
): string {
  if (endDate) return formatSpan(startDate, endDate);
  const end = expectedEndDate ? `Expected ${formatMonth(expectedEndDate)}` : "Present";
  return `${formatMonth(startDate)} – ${end}`;
}

/** `Associate of Science, Computer Science` — the credential, then the field. */
export function formatCredential(education: { studyType: string; area: string }): string {
  return `${education.studyType}, ${education.area}`;
}

/**
 * `GPA 4.0`, or nothing at all. The label lives here rather than in the markup
 * so the page and the document cannot disagree about how a score is worded.
 */
export function formatScore(score: string | undefined): string | undefined {
  return score === undefined ? undefined : `GPA ${score}`;
}

/**
 * Joins facts with the separator both surfaces use, dropping the ones that
 * aren't there: `["Aug 2024 – Present", undefined]` -> `Aug 2024 – Present`.
 * The separator lives here so the page and the document cannot punctuate the
 * same line differently.
 */
export function joinFacts(...facts: (string | undefined)[]): string {
  return facts.filter((fact) => fact !== undefined).join(" · ");
}

/**
 * `https://github.com/HefKer` -> `github.com/HefKer`. The document prints URLs
 * as text, where a scheme and a `www.` are noise a reader has to skip.
 */
export function formatProfileUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

/**
 * `Python, C` — a skill category's keywords as one line. The separator lives
 * here, not in the markup, so the page and the document cannot punctuate the
 * same category differently.
 */
export function formatKeywords(keywords: string[]): string {
  return keywords.join(", ");
}

/** `Spanish — Native`. A language with no fluency stated says nothing at all. */
export function formatSpokenLanguage(language: { language: string; fluency: string }): string {
  return `${language.language} — ${language.fluency}`;
}
