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

/** Where a segmented bar reads a shape knob: its track's height, and the font size its segments fall back to. */
const SEGMENTED_SHIPS_AS: Record<string, (value: string) => string> = {
  '--wzl-button-h': (v) => `height: var(--tb-h, ${v})`,
  '--wzl-field-font-size': (v) => `--btn-fontsize: ${v}`,
};

const BUTTON_CSS = 'packages/ui/src/components/Button/Button.module.css';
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
  return cssBlocks(BUTTON_CSS, rules);
}

/** A segmented bar's tuning, as declarations in its track's `.root` rule, where every segment inherits the glass. */
function segmentedDeltas(deltas: [string, string][]): string[] {
  const root = deltas.map(([k, v]) => getOwn(SEGMENTED_SHIPS_AS, k)?.(v) ?? `${k}: ${v}`);
  return cssBlocks(SEGMENTED_CSS, { '.root': root });
}

/** The declarations to change to ship the tuned look, each under the file and rule it goes in, replacing the
 *  declaration of that name there: `Button.module.css` for a button, `segmentedControl.module.css` for a segmented
 *  bar. The accent is the theme's, previewed but not exported. */
export function exportDeltas(c: ButtonLabConfig): string {
  const deltas = knobDeltas(c);
  const out = c.target === 'segmented' ? segmentedDeltas(deltas) : buttonDeltas(deltas);
  return out.length === 0 ? '/* No deltas: every knob is at what ships. */' : out.join('\n');
}
