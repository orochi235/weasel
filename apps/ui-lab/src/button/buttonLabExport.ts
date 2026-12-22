import { getOwn } from '@weasel-js/registry';
import { knobDeltas, type ButtonLabConfig } from './buttonLabConfig';

/** Where a shape hook's tuned value ships. Set on `.button`, the hook would size every button at the md size the lab
 *  tunes and override the theme's own hook, so it ships as md's `--btn-*` value with the hook still read first. */
const SHIPS_AS: Record<string, { rule: '.button' | '.size_md'; prop: string; hooked: boolean }> = {
  '--wzl-button-radius': { rule: '.button', prop: '--btn-radius', hooked: true },
  '--wzl-button-font-weight': { rule: '.button', prop: '--btn-fontweight', hooked: true },
  '--wzl-button-h': { rule: '.size_md', prop: '--btn-height', hooked: true },
  '--wzl-button-pad-x': { rule: '.size_md', prop: '--btn-padx', hooked: true },
  '--wzl-field-font-size': { rule: '.size_md', prop: '--btn-fontsize', hooked: false },
};

/** md's row of `SIZES` in ui-logic's `button.ts` as it ships, each field the source text, and the field a shape knob
 *  sets. `buttonMetrics` measures from these, so a shipped `.size_md` value has to land here too. */
export const MD_SIZES_SHIPS = { height: "'--wzl-control-h'", padX: "'--wzl-space-6'", icon: '14', font: "'--wzl-font-size'" };
const MD_SIZES_FIELD: Record<string, keyof typeof MD_SIZES_SHIPS> = {
  '--wzl-button-h': 'height', '--wzl-button-pad-x': 'padX', '--wzl-field-font-size': 'font',
};
/** The line in `buttonMetrics` that measures the weight `.button`'s `--btn-fontweight` falls back to. */
export const WEIGHT_SHIPS = "weight: envFontWeight(env, '--wzl-button-font-weight', envFontWeight(env, '--wzl-font-weight-medium', 500)),";

const BUTTON_CSS = 'packages/ui/src/components/Button/Button.module.css';
const BUTTON_LOGIC = 'packages/ui-logic/src/button.ts';
const ALONG_CSS = 'packages/ui/src/components/Segmented/segmentsAlong.module.css';
const SEGMENTED_CSS = 'packages/ui/src/components/Segmented/segmentedControl.module.css';

/** `lines` under each rule that has any, sorted, after a comment naming the file they go in. */
function cssBlocks(file: string, rules: Record<string, string[]>): string[] {
  const blocks = Object.entries(rules).filter(([, lines]) => lines.length > 0)
    .map(([rule, lines]) => `${rule} {\n${lines.sort().map((l) => `  ${l};`).join('\n')}\n}`);
  return blocks.length === 0 ? [] : [`/* ${file} */`, ...blocks];
}

/** A button's tuning, as `Button.module.css` declarations. */
function buttonDeltas(deltas: [string, string][]): string[] {
  const rules: Record<'.button' | '.size_md', string[]> = { '.button': [], '.size_md': [] };
  for (const [k, v] of deltas) {
    const to = getOwn(SHIPS_AS, k);
    rules[to?.rule ?? '.button'].push(`${to?.prop ?? k}: ${to?.hooked ? `var(${k}, ${v})` : v}`);
  }
  return [...cssBlocks(BUTTON_CSS, rules), ...metricsDeltas(deltas)];
}

/** The edits to ui-logic's `button.ts` that keep `buttonMetrics` measuring what a tuned shape draws: md's row of
 *  `SIZES`, and the weight's fallback. */
function metricsDeltas(deltas: [string, string][]): string[] {
  const md = { ...MD_SIZES_SHIPS };
  let weight: string | undefined;
  for (const [k, v] of deltas) {
    const field = getOwn(MD_SIZES_FIELD, k);
    if (field !== undefined) md[field] = String(parseFloat(v));
    if (k === '--wzl-button-font-weight') weight = v;
  }
  const out: string[] = [];
  if (deltas.some(([k]) => getOwn(MD_SIZES_FIELD, k) !== undefined)) {
    out.push(`/* ${BUTTON_LOGIC}, md's row of SIZES */`, `  md: { height: ${md.height}, padX: ${md.padX}, icon: ${md.icon}, font: ${md.font} },`);
  }
  if (weight !== undefined) {
    out.push(`/* ${BUTTON_LOGIC}, buttonMetrics */`, `      weight: envFontWeight(env, '--wzl-button-font-weight', ${weight}),`);
  }
  return out;
}

function segmentedDeltas(deltas: [string, string][]): string[] {
  const root: string[] = [];
  const tiled: string[] = [];
  const vertical: string[] = [];
  const along: string[] = [];
  for (const [key, value] of deltas) {
    if (key === '--wzl-button-h') {
      const height = `var(--tb-h, ${value})`;
      const segment = `calc(${height} - 2 * var(--wzl-space-1))`;
      root.push(`height: ${height}`);
      tiled.push(`grid-auto-rows: ${segment}`);
      vertical.push(`min-height: ${segment}`);
      along.push(`--_h: ${height}`);
    } else if (key === '--wzl-field-font-size') {
      const font = `--btn-fontsize: ${value}`;
      root.push(font);
      along.push(font);
    } else {
      root.push(`${key}: ${value}`);
    }
  }
  return [
    ...cssBlocks(SEGMENTED_CSS, {
      '.root': root,
      '.root.tiled': tiled,
      ".root[data-orientation='vertical'] > .segment": vertical,
    }),
    ...cssBlocks(ALONG_CSS, { '.root': along }),
  ];
}

/** The declarations to change to ship the tuned look, each under the file and rule it goes in, replacing the
 *  declaration of that name there: `Button.module.css` for a button, `segmentedControl.module.css` for a segmented
 *  bar. A button's shape also edits the metrics in ui-logic's `button.ts`, so its measure agrees with what it draws.
 *  The accent is the theme's, previewed but not exported. */
export function exportDeltas(c: ButtonLabConfig): string {
  const deltas = knobDeltas(c);
  const out = c.target === 'segmented' ? segmentedDeltas(deltas) : buttonDeltas(deltas);
  return out.length === 0 ? '/* No deltas: every knob is at what ships. */' : out.join('\n');
}
