import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { readModuleCss } from '../../../testing/readModuleCss';
import { PropertyPanel } from './PropertyPanel';

const panelOf = (el: HTMLElement) => el.firstElementChild as HTMLElement;

describe('PropertyPanel header actions', () => {
  it('renders actions beside the title, outside the heading', () => {
    render(
      <PropertyPanel title="Dispatch" actions={<button type="button">Clear</button>}>
        body
      </PropertyPanel>,
    );
    const heading = screen.getByRole('heading', { name: 'Dispatch' });
    const action = screen.getByRole('button', { name: 'Clear' });
    expect(heading.contains(action)).toBe(false);
    expect(heading.parentElement).toBe(action.parentElement?.parentElement);
  });

  it('renders actions without a title', () => {
    render(<PropertyPanel actions={<button type="button">Clear</button>}>body</PropertyPanel>);
    expect(screen.getByRole('button', { name: 'Clear' })).toBeTruthy();
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('keeps the heading in its header row when there are no actions', () => {
    const { container } = render(<PropertyPanel title="T">x</PropertyPanel>);
    // The sheet draws its contents in one surface; the header row comes first in it, and the heading first in the row.
    const panel = panelOf(container);
    expect(panel.childElementCount).toBe(1);
    const row = panel.firstElementChild?.firstElementChild;
    expect(row?.tagName).toBe('DIV');
    expect(row?.firstElementChild?.tagName).toBe('H2');
  });
});

describe('PropertyPanel selectability', () => {
  it('is chrome by default: no selectable marker', () => {
    const { container } = render(<PropertyPanel title="T">x</PropertyPanel>);
    expect(panelOf(container).hasAttribute('data-selectable')).toBe(false);
  });

  it('marks a panel selectable on request', () => {
    const { container } = render(<PropertyPanel selectable>x</PropertyPanel>);
    expect(panelOf(container).dataset.selectable).toBe('true');
  });

  it('makes a debug panel selectable unless told otherwise', () => {
    const debug = render(<PropertyPanel stance="debug">x</PropertyPanel>);
    expect(panelOf(debug.container).dataset.selectable).toBe('true');
    const off = render(<PropertyPanel stance="debug" selectable={false}>x</PropertyPanel>);
    expect(panelOf(off.container).dataset.selectable).toBe('false');
  });

  // jsdom computes no user-select, so this reads the stylesheet: a proxy for the family reading one inherited
  // property that a panel sets either way. PropertyPanel.select.browser.test.tsx checks the computed values.
  it('lets the nearest panel that says decide for the family inside it', () => {
    const css = readModuleCss(resolve(__dirname, '../Properties.module.css'));
    expect(css).toMatch(/\.cardList\s*\{\s*-webkit-user-select: var\(--_prop-select, none\);\s*user-select: var\(--_prop-select, none\);/);
    expect(css).toMatch(/\.panel\[data-selectable='true'\]\s*\{\s*--_prop-select: text;/);
    expect(css).toMatch(/\.panel\[data-selectable='false'\]\s*\{\s*--_prop-select: none;/);
  });
});
