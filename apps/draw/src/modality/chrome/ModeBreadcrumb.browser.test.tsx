import { afterEach, describe, expect, it } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { FREE_TRANSFORM, PATH_EDIT, type ModeDefinition } from '@weasel-js/modes';
import '@weasel-js/theme/tokens.css';
import { ModeBreadcrumb } from './ModeBreadcrumb';
import { withIcons as WithIcons } from '../../testIcons';

const LONG = 'https://example.com/a-very-long-unbroken-group-name-pasted-from-somewhere-far-away';

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  root?.unmount();
  host?.remove();
  root = null;
  host = null;
});

function mount(mode: ModeDefinition, withGroup: boolean, width = 320): HTMLElement {
  host = document.createElement('div');
  host.style.cssText = `position: relative; width: ${width}px; height: 80px; overflow: hidden;`;
  document.body.appendChild(host);
  root = createRoot(host);
  flushSync(() => root!.render(
    <WithIcons>
      <ModeBreadcrumb
        mode={mode}
        targetLabel={LONG}
        group={withGroup ? { label: LONG, onExit: () => {} } : null}
        onExit={() => {}}
        onCommit={() => {}}
        onCancel={() => {}}
      />
    </WithIcons>,
  ));
  return host;
}

function expectButtonsInside(box: HTMLElement, names: string[]): void {
  const edge = box.getBoundingClientRect();
  const buttons = [...box.querySelectorAll('button')];
  for (const name of names) {
    const button = buttons.find((b) => b.textContent?.startsWith(name));
    expect(button, name).toBeDefined();
    const rect = button!.getBoundingClientRect();
    expect(rect.right, name).toBeLessThanOrEqual(edge.right + 0.5);
    expect(rect.left, name).toBeGreaterThanOrEqual(edge.left - 0.5);
  }
}

describe('ModeBreadcrumb in a narrow workspace', () => {
  it('cuts a long group label short so Exit stays in the bar, and titles it with the whole name', () => {
    const box = mount(PATH_EDIT, true);
    expectButtonsInside(box, ['Exit']);
    const labels = [...box.querySelectorAll<HTMLElement>('span[title]')];
    expect(labels.length).toBe(2);
    for (const label of labels) {
      expect(label.title).toBe(LONG);
      expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
    }
  });

  it('keeps Cancel and Commit in the bar with a long group and a long target at once', () => {
    const box = mount(FREE_TRANSFORM, true, 480);
    expectButtonsInside(box, ['Cancel', 'Commit']);
    for (const label of box.querySelectorAll<HTMLElement>('span[title]')) expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
  });
});
