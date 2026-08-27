/**
 * The path to the private contact facts, replaced at compile time by Vite's
 * `define` — `null` in every build but a `--private` one. Declared here rather
 * than read from `process.env` so that no ambient environment variable can put
 * a phone number in the published document. See astro.config.mjs.
 */
declare const __RESUME_PRIVATE_CONTACT__: string | null;
