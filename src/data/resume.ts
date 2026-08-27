import source from "./resume.yaml?raw";
import { parseResume } from "./resume-schema";

/**
 * Parsed at module load, which means at build time: malformed source crashes
 * the build rather than shipping a resume with a section quietly missing.
 */
export const resume = parseResume(source);
