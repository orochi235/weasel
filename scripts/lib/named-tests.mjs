/** What `test:fleet --tests` names, as its `fleet-fail:` lines print it: a test file, or a gate check by its npm script. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readCi, sourceChecks } from './ci-steps.mjs';

/** `names` parted into the test files under `root` and the checks ci.yml runs there. Throws on a name that is neither. */
export const namedTests = (root, names) => {
  const known = new Set(sourceChecks(readCi(readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8')).steps).map(([name]) => name));
  const files = names.filter((name) => !known.has(name));
  const missing = files.filter((file) => !existsSync(join(root, file)));
  if (missing.length > 0) throw new Error(`--tests names neither a file nor a check ci.yml runs: ${missing.join(', ')}`);
  return { files, checks: names.filter((name) => known.has(name)) };
};
