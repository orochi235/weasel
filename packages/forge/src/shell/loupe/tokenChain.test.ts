import { afterEach, expect, it, vi } from 'vitest';
import { cssRulesOf } from '../../styles/styleSheets';
import { tokenChain } from './tokenChain';

// jsdom's CSSOM reads no var() shorthand, so the sheet's rules are stood in as Chromium reports them.
vi.mock('../../styles/styleSheets', async (original) => {
  const actual = await original<typeof import('../../styles/styleSheets')>();
  return { ...actual, cssRulesOf: vi.fn(actual.cssRulesOf) };
});

const declarations = (text: string) => {
  const style = document.createElement('div').style;
  style.cssText = text;
  return style;
};

const list = (rules: object[]) => rules as unknown as CSSRuleList;

afterEach(() => {
  document.head.replaceChildren();
  document.body.replaceChildren();
  vi.mocked(cssRulesOf).mockReset();
});

it('walks again when an ancestor’s class changes which rule supplies the same color', () => {
  document.head.append(document.createElement('style'));
  document.body.innerHTML = '<div class="a"><p class="x">Hi</p></div>';
  const p = document.querySelector('.x') as HTMLElement;
  vi.mocked(cssRulesOf).mockReturnValue(
    list([
      { type: 1, selectorText: '.a .x', style: declarations('color: var(--wzl-accent)'), cssRules: list([]) },
      { type: 1, selectorText: '.b .x', style: declarations('color: var(--wzl-link)'), cssRules: list([]) },
    ]),
  );
  const at = { element: p, property: 'color', value: 'rgb(0, 0, 255)' } as const;
  expect(tokenChain(at)[0]?.selector).toBe('.a .x');
  (p.parentElement as HTMLElement).className = 'b';
  expect(tokenChain(at)[0]?.selector).toBe('.b .x');
});

it('walks again when a style element in the body is rewritten', async () => {
  const sheet = document.body.appendChild(document.createElement('style'));
  sheet.textContent = '.x { color: blue }';
  document.body.insertAdjacentHTML('beforeend', '<p class="x">Hi</p>');
  const p = document.querySelector('.x') as HTMLElement;
  let rules = list([{ type: 1, selectorText: '.x', style: declarations('color: var(--wzl-accent)'), cssRules: list([]) }]);
  vi.mocked(cssRulesOf).mockImplementation(() => rules);
  const at = { element: p, property: 'color', value: 'rgb(0, 0, 255)' } as const;
  expect(tokenChain(at)[0]?.declared).toBe('var(--wzl-accent)');
  rules = list([{ type: 1, selectorText: '.x', style: declarations('color: var(--wzl-link)'), cssRules: list([]) }]);
  sheet.textContent = '.x { color: blue; }';
  expect(tokenChain(at)[0]?.declared).toBe('var(--wzl-link)');
});

it('walks again when a sheet is edited through the CSSOM, with no DOM change and the same color', () => {
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = '.x { color: var(--wzl-accent) }';
  const sheet = style.sheet as CSSStyleSheet;
  document.body.innerHTML = '<p class="x">Hi</p>';
  const p = document.querySelector('.x') as HTMLElement;
  vi.mocked(cssRulesOf).mockImplementation((s) => s.cssRules);
  const at = { element: p, property: 'color', value: 'rgb(0, 0, 255)' } as const;
  expect(tokenChain(at)[0]?.declared).toBe('var(--wzl-accent)');
  sheet.insertRule('.x { color: var(--wzl-link) }', 1);
  expect(tokenChain(at)[0]?.declared).toBe('var(--wzl-link)');
  sheet.deleteRule(1);
  expect(tokenChain(at)[0]?.declared).toBe('var(--wzl-accent)');
  // As `replaceSync` does: every rule new, as many as before.
  sheet.deleteRule(0);
  sheet.insertRule('.x { color: var(--wzl-ink) }', 0);
  expect(tokenChain(at)[0]?.declared).toBe('var(--wzl-ink)');
  // One replaced between two that stand.
  sheet.insertRule('.a { margin: 0 }', 0);
  sheet.insertRule('.b { margin: 0 }', 2);
  expect(tokenChain(at)[0]?.declared).toBe('var(--wzl-ink)');
  sheet.deleteRule(1);
  sheet.insertRule('.x { color: var(--wzl-link) }', 1);
  expect(tokenChain(at)[0]?.declared).toBe('var(--wzl-link)');
});
