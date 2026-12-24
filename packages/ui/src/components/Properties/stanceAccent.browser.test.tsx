import '@weasel-js/theme/tokens.css';
import { afterEach, expect, test } from 'vitest';
import s from './Properties.module.css';

// Whether a stance recolors a panel's controls turns on how the cascade treats a registered
// custom property left unset, which only a real browser answers.

let host: HTMLElement | undefined;
afterEach(() => {
  host?.remove();
  document.documentElement.style.removeProperty('--wzl-stance-debug-accent');
});

function accentOf(html: string): (part: string) => string {
  host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  return (part) => getComputedStyle(host!.querySelector(`[data-part="${part}"]`)!).getPropertyValue('--wzl-accent').trim();
}

const panel = (attrs: string, inner = '') =>
  `<div class="${s.panel}" data-motif="sheet" ${attrs}><i data-part="${attrs.match(/data-part-of="(\w+)"/)?.[1] ?? 'x'}"></i>${inner}</div>`;

test('a stance whose theme declares no accent leaves the controls inside it as they were', () => {
  const accent = accentOf(`<i data-part="page"></i>${panel('data-stance="debug" data-part-of="debug"')}`);
  expect(accent('debug')).toBe(accent('page'));
});

test("a stance recolors the controls inside it with its theme's accent", () => {
  document.documentElement.style.setProperty('--wzl-stance-debug-accent', 'rgb(0, 200, 0)');
  const accent = accentOf(panel('data-stance="debug" data-part-of="debug"'));
  expect(accent('debug')).toBe('rgb(0, 200, 0)');
});

test('a named tint wins over a stance accent', () => {
  document.documentElement.style.setProperty('--wzl-stance-debug-accent', 'rgb(0, 200, 0)');
  const accent = accentOf(panel('data-stance="debug" data-tint="red" style="--wzl-tint: rgb(255, 0, 0)" data-part-of="tinted"'));
  expect(accent('tinted')).toBe('rgb(255, 0, 0)');
});

test('a nested stance with no accent keeps the one its container gave it, stance or tint', () => {
  document.documentElement.style.setProperty('--wzl-stance-debug-accent', 'rgb(0, 200, 0)');
  const accent = accentOf(
    panel('data-stance="debug" data-part-of="outer"', panel('data-stance="aside" data-nested data-part-of="inStance"')) +
      panel('data-tint="red" style="--wzl-tint: rgb(255, 0, 0)" data-part-of="tinted"', panel('data-stance="aside" data-nested data-part-of="inTint"')),
  );
  expect(accent('inStance')).toBe('rgb(0, 200, 0)');
  expect(accent('inTint')).toBe('rgb(255, 0, 0)');
});

test('a tint that reads the accent keeps the accent around it even with a stance', () => {
  document.documentElement.style.setProperty('--wzl-stance-debug-accent', 'rgb(0, 200, 0)');
  const accent = accentOf(
    `<div style="--wzl-accent: rgb(0, 0, 255)">${panel('data-stance="debug" data-tint="accent" data-tint-accent style="--wzl-tint: var(--wzl-accent)" data-part-of="tinted"')}</div>`,
  );
  expect(accent('tinted')).toBe('rgb(0, 0, 255)');
});
