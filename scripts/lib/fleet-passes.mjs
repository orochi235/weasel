/**
 * Which passes from a fleet run's log go into the pass ledger (`scripts/lib/test-ledger.mjs`). A part of
 * the run (the one suite job, or each of `rest` and `browser`) counts only when its tree check matched
 * the commit (`fleet-tree: N changed path(s) match <sha>`), its tree held to the end (`fleet-tree: the
 * tree held …`), and nothing in it said the run was void, aborted, or too loaded. A vitest process prints its
 * passes only on reaching its run's end, which a cancelled run does with tests it never ran. A file with any `fleet-fail:` line records nothing.
 */
import { failedFileOf } from './fleet-first.mjs';

const MATCH = /^fleet-tree: \d+ changed path\(s\) match ([0-9a-f]+)/;
const HELD = /^fleet-tree: the tree held /;
const SPOILED = /this run is void|fleet-abort:|weasel: too-loaded:|this fleet run tested the wrong tree/;

/** Hears a run's lines, each with the part that printed it; `passes()` lists the `{ file, project }` that count. */
export const passCollector = (commit) => {
  const parts = new Map();
  const failed = new Set();
  const partOf = (name) => {
    if (!parts.has(name)) parts.set(name, { matched: false, held: false, spoiled: false, passes: [] });
    return parts.get(name);
  };
  const heard = (line, name = 'suite') => {
    const part = partOf(name);
    const file = failedFileOf(line);
    if (file) failed.add(file);
    const match = MATCH.exec(line);
    if (match && commit.startsWith(match[1])) part.matched = true;
    if (HELD.test(line)) part.held = true;
    if (SPOILED.test(line)) part.spoiled = true;
    if (line.startsWith('fleet-pass: ')) {
      const [project, ...files] = line.slice('fleet-pass: '.length).trim().split(/\s+/);
      for (const f of files) part.passes.push({ file: f, project });
    }
  };
  const counts = (part) => part.matched && part.held && !part.spoiled;
  const passes = () => [...parts.values()].filter(counts).flatMap((p) => p.passes).filter(({ file }) => !failed.has(file));
  /** Why each part that printed passes does not count, for the run's closing line. */
  const refused = () => [...parts].filter(([, p]) => p.passes.length > 0 && !counts(p)).map(([name, p]) =>
    `${name}: ${p.spoiled ? 'void or aborted' : !p.matched ? 'no tree match for the commit' : 'the tree was not held to the end'}`);
  return { heard, passes, refused };
};
