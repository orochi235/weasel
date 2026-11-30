import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss, { type Rule } from 'postcss';
import { expect, it } from 'vitest';

const root = postcss.parse(readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'fonts.css'), 'utf8'));
const declarationsOf = (selector: string) => {
  const rule = root.nodes.find((n): n is Rule => n.type === 'rule' && n.selector === selector);
  return Object.fromEntries((rule?.nodes ?? []).flatMap((d) => (d.type === 'decl' ? [[d.prop, d.value]] : [])));
};

it('redeclares every inherited font property from :root on a separately themed subtree', () => {
  expect(declarationsOf(':where([data-wzl-theme])')).toEqual(declarationsOf(':root'));
});
