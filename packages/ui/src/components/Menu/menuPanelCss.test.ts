import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MENU_BORDER_WIDTH, MENU_CARET_SIZE, MENU_DEPTH_STEP, MENU_ICON_SIZE, MENU_MIN_WIDTH } from '@weasel-js/ui-logic';

// The DOM menu's stylesheet sets out the lengths `menuPanelMetrics` reads, which size the HUD menu too. jsdom
// resolves no var(), so this reads them as text; `measure.browser.test.tsx` holds the laid-out box to the measure.
const menuCss = readFileSync(resolve(__dirname, 'Menu.module.css'), 'utf8');
const tokensCss = readFileSync(resolve(__dirname, '../../../../theme/src/generated/tokens.css'), 'utf8');
const surfaceCss = readFileSync(resolve(__dirname, '../Popover/Popover.module.css'), 'utf8');

/** The declarations of `selector`'s first rule in `css`. */
function rule(selector: string, css = menuCss): Record<string, string> {
  const at = css.indexOf(`\n${selector} {`);
  expect(at, selector).toBeGreaterThanOrEqual(0);
  const body = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
  return Object.fromEntries(body.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
    const i = d.indexOf(':');
    return [d.slice(0, i).trim(), d.slice(i + 1).trim()];
  }));
}

describe('Menu.module.css lays a panel out as measureMenuPanel measures it', () => {
  // The family is the container's: the measure reads it off the panel (`MeasureEnv.family`), so no rule sets one.
  it('sets a panel in --wzl-font-size inside a MENU_BORDER_WIDTH border, padded by --wzl-space-2, no narrower than MENU_MIN_WIDTH', () => {
    expect(rule('.surface', surfaceCss)).toMatchObject({
      border: `${MENU_BORDER_WIDTH}px solid var(--wzl-border)`, 'font-size': 'var(--wzl-font-size)',
    });
    expect(rule('.surface', surfaceCss)).not.toHaveProperty('font-family');
    expect(rule('.panel')).toMatchObject({
      'box-sizing': 'border-box', padding: 'var(--wzl-space-2)', 'min-width': `min(${MENU_MIN_WIDTH}px, var(--menu-max-width, 100dvw))`,
      'line-height': 'var(--wzl-leading-snug)',
    });
  });

  it('caps a panel at the visible viewport\'s height, as placement bounds it, and scrolls what is past it', () => {
    expect(rule('.panel')).toMatchObject({ 'max-height': 'var(--menu-max-height, 100dvh)', 'overflow-y': 'auto' });
  });

  it('caps a panel at the viewport\'s width, a long row label ending in an ellipsis so the row\'s value stays on screen', () => {
    expect(rule('.panel')).toMatchObject({ 'max-width': 'var(--menu-max-width, 100dvw)' });
    // Sized by its contents, not by the room its last `left` leaves, so placement measures the width it needs.
    expect(rule('.panel')).toMatchObject({ width: 'max-content' });
    expect(rule('.row .label')).toMatchObject({ overflow: 'hidden', 'text-overflow': 'ellipsis' });
  });

  it('sets a row a small control tall, its columns the icon, the label, and the trailing part, a --wzl-space-2 apart', () => {
    expect(rule('.row')).toMatchObject({
      'grid-template-columns': `${MENU_ICON_SIZE}px minmax(0, auto) minmax(0, max-content)`,
      gap: 'var(--wzl-space-2)',
      'box-sizing': 'border-box',
      height: 'var(--wzl-control-h-sm)',
      padding: '0 var(--wzl-space-2)',
    });
  });

  it('starts a row --wzl-space-8, which every theme sets to MENU_DEPTH_STEP, further in for each level of its depth', () => {
    expect(rule('.row')).toMatchObject({ 'padding-inline-start': 'calc(var(--wzl-space-2) + var(--menu-row-depth, 0) * var(--wzl-space-8))' });
    const steps = [...tokensCss.matchAll(/--wzl-space-8: ([^;]+);/g)].map((m) => m[1]);
    expect(new Set(steps)).toEqual(new Set([`${MENU_DEPTH_STEP}px`]));
  });

  it('pads a row\'s label --wzl-space-8 at its end, past the gap before the trailing part', () => {
    expect(rule('.row .label')).toMatchObject({ 'padding-inline-end': 'var(--wzl-space-8)' });
  });

  it('leaves a label outside a row, such as a menu bar title, unpadded', () => {
    expect(rule('.label')).not.toHaveProperty('padding-inline-end');
  });

  it('sets a separator as a 1px rule with --wzl-space-1 either side, and a caret MENU_CARET_SIZE wide', () => {
    expect(rule('.separator')).toMatchObject({ height: '1px', margin: 'var(--wzl-space-1) 0' });
    expect(rule('.caret')).toMatchObject({ width: `${MENU_CARET_SIZE}px` });
  });

  it('points a submenu caret toward the inline end: right in a left-to-right menu, left in a right-to-left one', () => {
    expect(rule('.caret')).toMatchObject({ transform: 'rotate(-90deg)' });
    expect(rule('.caret:dir(rtl)')).toMatchObject({ transform: 'rotate(90deg)' });
  });
});
