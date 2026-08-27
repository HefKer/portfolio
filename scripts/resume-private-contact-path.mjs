// Where the private contact source lives when the generator isn't told.
//
// Its own module because both the generator and its test need it, and importing
// the generator runs it. See src/data/resume-private-contact.ts for why the
// default is a path outside the repository.
import { isAbsolute, join, relative, resolve } from "node:path";

const DEFAULT_RELATIVE_PATH = join("hefker.dev", "resume-private-contact.yaml");

/**
 * `RESUME_PRIVATE_CONTACT` wins; otherwise `$XDG_CONFIG_HOME/hefker.dev/…`,
 * falling back to `~/.config`. A relative `XDG_CONFIG_HOME` is ignored, as the
 * XDG spec requires.
 */
export function resolvePrivateContactPath(env, homeDirectory) {
  if (env.RESUME_PRIVATE_CONTACT) return resolve(env.RESUME_PRIVATE_CONTACT);

  const configHome =
    env.XDG_CONFIG_HOME && isAbsolute(env.XDG_CONFIG_HOME)
      ? env.XDG_CONFIG_HOME
      : join(homeDirectory, ".config");

  return join(configHome, DEFAULT_RELATIVE_PATH);
}

/**
 * Throws unless `path` sits outside `root`. Compared after resolving both, so
 * `repo/../repo/contact.yaml` is caught too.
 *
 * This lives in the generator rather than in the page that reads the file: by
 * the time the print route runs it has been bundled, and a repository root
 * derived from `import.meta.url` there points at a build chunk, not the repo.
 * The check has to happen where the path is still known to be a real one.
 */
export function assertOutsideRepository(path, root) {
  const inside = relative(resolve(root), resolve(path));
  if (inside === "" || (!inside.startsWith("..") && !isAbsolute(inside))) {
    throw new Error(
      `${path} is inside the repository. Private contact facts must live outside the ` +
        `repository, where no git operation can commit them.`,
    );
  }
}
