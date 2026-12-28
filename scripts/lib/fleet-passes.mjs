/**
 * Which passes from a fleet run's log go into the pass ledger (`scripts/lib/test-ledger.mjs`). A part of
 * the run (the one suite job, or each of `rest` and `browser`) counts only when its tree check matched
 * the commit (`fleet-tree: N changed path(s) match <sha>`), its tree held to the end (`fleet-tree: the
 * tree held …`), nothing in it said the run was void, aborted, too loaded, or crashed, and its exit status did not say
 * it stopped short either, since a line can be lost on its way here. A vitest process prints its passes only on
 * reaching its run's end, which a cancelled run does with tests it never ran. A file with any `fleet-fail:` line
 * records nothing.
 */
import { failedFileOf } from './fleet-first.mjs';
import { CRASHED_EXIT, TOO_LOADED_EXIT } from './too-loaded.mjs';

const MATCH = /^fleet-tree: \d+ changed path\(s\) match ([0-9a-f]+)/;
const HELD = /^fleet-tree: the tree held /;
/** What a line says spoiled its part. */
const SPOILED = [
  [/this run is void/, 'the tree changed during the run'],
  [/this fleet run tested the wrong tree/, 'it tested the wrong tree'],
  [/fleet-abort:/, 'it was aborted on a repeated failure'],
  [/weasel: too-loaded:/, 'its node was too loaded'],
  [/weasel: vitest-crashed:/, 'vitest crashed'],
];
/** What an exit status says, where no line did: onto exits 75 too, for a job its node lost. */
const STOPPED_SHORT = { [TOO_LOADED_EXIT]: `it exited ${TOO_LOADED_EXIT}`, [CRASHED_EXIT]: 'vitest crashed' };

/** Hears a run's lines, each with the part that printed it, and what each part exited with; `passes()` lists the `{ file, project }` that count. */
export const passCollector = (commit) => {
  const parts = new Map();
  const failed = new Set();
  const partOf = (name) => {
    if (!parts.has(name)) parts.set(name, { matched: false, held: false, spoiled: undefined, passes: [] });
    return parts.get(name);
  };
  const heard = (line, name = 'suite') => {
    const part = partOf(name);
    const file = failedFileOf(line);
    if (file) failed.add(file);
    const match = MATCH.exec(line);
    if (match && commit.startsWith(match[1])) part.matched = true;
    if (HELD.test(line)) part.held = true;
    part.spoiled ??= SPOILED.find(([said]) => said.test(line))?.[1];
    if (line.startsWith('fleet-pass: ')) {
      const [project, ...files] = line.slice('fleet-pass: '.length).trim().split(/\s+/);
      for (const f of files) part.passes.push({ file: f, project });
    }
  };
  const ended = (name, status) => {
    partOf(name).spoiled ??= STOPPED_SHORT[status];
  };
  const counts = (part) => part.matched && part.held && !part.spoiled;
  const passes = () => [...parts.values()].filter(counts).flatMap((p) => p.passes).filter(({ file }) => !failed.has(file));
  /** Why each part that printed passes does not count, for the run's closing line. */
  const refused = () => [...parts].filter(([, p]) => p.passes.length > 0 && !counts(p)).map(([name, p]) =>
    `${name}: ${p.spoiled ? p.spoiled : !p.matched ? 'no tree match for the commit' : 'the tree was not held to the end'}`);
  return { heard, ended, passes, refused };
};
