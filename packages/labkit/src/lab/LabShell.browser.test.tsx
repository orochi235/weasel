import '@weasel-js/theme/tokens.css';
import 'windease/styles.css';
import '../styles.less';
import './LabShell.browser.test.less';
import { cleanup } from '@testing-library/react';
import { Lab, LabShell } from '@weasel-js/labkit';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, test } from 'vitest';
import type { Instrument } from '../instrument/types';

afterEach(cleanup);

const Plain: Instrument = {
  name: 'Plain',
  initialState: () => ({}),
  canvas: { layers: [{ id: 'fill', draw: () => {} }] },
  render: () => null,
};

const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

// A header whose height followed its face moved the whole lab a pixel when the face arrived,
// and refit every trial's view a second time.
test('the header is as tall in any face, with its actions shown or folded into the menus', async () => {
  const heights = new Set<number>();
  for (const frameClass of ['lk-shell-frame', 'lk-shell-frame lk-shell-frame--wide']) {
    const { container } = renderWithIcons(
      <div className={frameClass}>
        <Lab instruments={[Plain, { ...Plain, name: 'Other' }]} />
      </div>,
    );
    await document.fonts.ready;
    const header = container.querySelector('.lk-shell-header') as HTMLElement;
    for (const face of ['', "'Courier New'", 'Georgia', 'system-ui']) {
      header.style.setProperty('--wzl-font-ui', face ? `${face}, sans-serif` : '');
      await frame();
      heights.add(header.getBoundingClientRect().height);
    }
    cleanup();
  }
  expect([...heights]).toHaveLength(1);
});

test("zeroes the body's margin under a shell with its bar, and leaves it under one without", () => {
  const margin = () => getComputedStyle(document.body).marginTop;
  const { rerender } = renderWithIcons(
    <div className="lk-shell-margin-host">
      <LabShell title="t">x</LabShell>
    </div>,
  );
  expect(margin()).toBe('0px');
  rerender(
    <div className="lk-shell-margin-host">
      <LabShell title="t" bar={false}>
        x
      </LabShell>
    </div>,
  );
  expect(margin()).toBe('8px');
});

describe("a lab takes the body's margin only when it is the page", () => {
  const margin = () => getComputedStyle(document.body).marginTop;
  const settled = async () => {
    await frame();
    await frame();
  };

  test('a headed lab in a sized panel leaves the margin', async () => {
    renderWithIcons(
      <div className="lk-shell-margin-host">
        <div className="lk-shell-margin-panel">
          <Lab instruments={[Plain]} />
        </div>
      </div>,
    );
    await settled();
    expect(margin()).toBe('8px');
  });

  // The tester page is itself framed, and a framed presenting lab always takes the margin (`.lk-lab--framed`), so
  // these two read the shell's own verdict.
  const isPage = (container: HTMLElement) =>
    container.querySelector('.lk-shell')?.classList.contains('lk-shell--page');

  test('an inline presenting lab in a sized box is not the page', async () => {
    const { container } = renderWithIcons(
      <div className="lk-shell-margin-host">
        <div className="lk-shell-margin-panel">
          <Lab instruments={[Plain]} present />
        </div>
      </div>,
    );
    await settled();
    expect(isPage(container)).toBe(false);
  });

  test('a full-page lab under the root and a wrapper takes it', async () => {
    renderWithIcons(
      <div className="lk-shell-margin-host">
        <div>
          <Lab instruments={[Plain]} />
        </div>
      </div>,
    );
    await settled();
    expect(margin()).toBe('0px');
  });

  test('a lab presenting over the whole page is the page, and takes the margin', async () => {
    const { container } = renderWithIcons(
      <div className="lk-shell-margin-host">
        <Lab instruments={[Plain]} present />
      </div>,
    );
    await settled();
    expect(isPage(container)).toBe(true);
    expect(margin()).toBe('0px');
  });

  test('follows a container resized from a panel to the page and back', async () => {
    const { container } = renderWithIcons(
      <div className="lk-shell-margin-host">
        <div className="lk-shell-margin-panel">
          <Lab instruments={[Plain]} />
        </div>
      </div>,
    );
    const panel = container.querySelector('.lk-shell-margin-panel') as HTMLElement;
    await settled();
    expect(margin()).toBe('8px');
    panel.classList.remove('lk-shell-margin-panel');
    await settled();
    expect(margin()).toBe('0px');
    panel.classList.add('lk-shell-margin-panel');
    await settled();
    expect(margin()).toBe('8px');
  });
});
