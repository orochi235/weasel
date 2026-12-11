/** A plot page holding a user journey as Mermaid `journey` text. */
import type { ExportResult, PlotPage } from '../../document';
import { Warnings } from '../../graphRead';
import { warnDroppedPageName } from '../common/lines';
import { distinctSpellings } from '../common/spellings';
import { oneLine } from '../common/text';

/** A step's name as it opens its line: `(untitled)` for none, since Mermaid reads a step only with a name, a leading
 *  `%%` dropped, which would make the line a comment, the `{` after a leading `accTitle` or `accDescr` dropped, which
 *  would open accessibility text, and `null` for a name opening with `title` or `section` and a space, or that is
 *  `accTitle` or `accDescr`, which Mermaid reads as that statement. */
function stepName(name: string, warn: (m: string) => void): string | null {
  let out = name;
  if (out.startsWith('%%')) {
    warn('Mermaid reads a line opening with "%%" as a comment; a leading "%%" in step names was dropped.');
    while (out.startsWith('%%')) out = out.replace(/^%+\s*/, '');
  }
  if (/^acc(?:Title|Descr)\s*\{/.test(out)) {
    warn('Mermaid reads a line opening "accTitle {" or "accDescr {" as accessibility text; that "{" in step names was dropped.');
    out = out.replace(/^(acc(?:Title|Descr))\s*\{\s*/, '$1 ').trim();
  }
  if (/^(?:title|section)\s/.test(out)) {
    warn('Mermaid reads a step named "title …" or "section …" as that statement; those steps were dropped.');
    return null;
  }
  if (/^acc(?:Title|Descr)$/.test(out)) {
    warn('Mermaid reads a step named "accTitle" or "accDescr" as accessibility text; those steps were dropped.');
    return null;
  }
  if (out !== '') return out;
  warn('Mermaid reads a step only with a name; steps with none were written as "(untitled)".');
  return '(untitled)';
}

/** Writes `page`'s journey as Mermaid. Throws on a page holding another kind of chart. */
export function writeMermaidJourney(page: PlotPage): ExportResult {
  const data = page.data;
  if (data.kind !== 'journey') throw new Error(`Mermaid writes this chart as a journey only; the page holds a ${(data as { kind: string }).kind}`);
  const warnings = new Warnings();
  warnDroppedPageName(page, (m) => warnings.add(m));
  const plain = (text: string, syntax: RegExp): string => {
    const s = oneLine(text, 'journey', (m) => warnings.add(m));
    if (!syntax.test(s)) return s.trim();
    warnings.add('Mermaid journey text holds no "#", ";" or ":" (nor "," in an actor); they were dropped.');
    return s.replace(syntax, '').trim();
  };
  const lines = ['journey'];
  const title = data.title !== undefined ? plain(data.title, /[#;]/g) : '';
  if (title !== '') lines.push(`  title ${title}`);
  const actorNames = distinctSpellings(
    data.sections.flatMap((section) => section.tasks.flatMap((t) => t.actors)), (a) => plain(a, /[#:;,]/g),
    () => warnings.add('Mermaid would read some actors as one once written; they were numbered to stay apart.'), ' ',
  );
  data.sections.forEach((section, s) => {
    const heading = section.name !== undefined ? plain(section.name, /[#:;]/g) : '';
    if (heading !== '') lines.push(`  section ${heading}`);
    else if (s > 0) warnings.add('Mermaid holds a section with no name only first; its steps were written under the section before.');
    for (const t of section.tasks) {
      const score = Math.min(5, Math.max(1, Math.round(Number.isFinite(t.score) ? t.score : 1)));
      if (score !== t.score) warnings.add('Mermaid scores are whole numbers from 1 to 5; others were rounded into that range.');
      const actors = t.actors.map((a) => actorNames.get(a) ?? '').filter((a) => a !== '');
      const name = stepName(plain(t.name, /[#:;]/g), (m) => warnings.add(m));
      if (name === null) continue;
      lines.push(`    ${name}: ${score}${actors.length > 0 ? `: ${actors.join(', ')}` : ''}`);
    }
  });
  return { text: `${lines.join('\n')}\n`, warnings: warnings.all() };
}
