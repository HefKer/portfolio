import type { Basics } from "./resume-schema";

/**
 * The URL of a named social profile — `GitHub`, `LinkedIn`, `Website`.
 *
 * `basics` is the one place the site states an email address or a profile URL,
 * and the landing page reads it through here rather than keeping its own copy.
 * The wording stays separate: the landing page says who Nelson is, the resume
 * summary names the role he wants. Only the facts are shared.
 *
 * Throws rather than returning `undefined`: a renamed or removed profile
 * should stop the build, not ship a link reading `href="undefined"`. The
 * network is matched exactly — `github` is a typo, not a spelling.
 */
export function profileUrl(basics: Basics, network: string): string {
  const profile = basics.profiles.find((candidate) => candidate.network === network);
  if (!profile) {
    throw new Error(
      `no ${network} profile in resume basics — profiles are ${basics.profiles
        .map((candidate) => candidate.network)
        .join(", ")}`,
    );
  }
  return profile.url;
}
