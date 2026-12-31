import '@weasel-js/theme/tokens.css';
import 'windease/styles.css';
import '../styles.less';
import './LabShell.browser.test.less';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { Lab, LabShell } from '@weasel-js/labkit';
import { pref } from '@weasel-js/prefs';
import { ActionsProvider } from '@weasel-js/routing/react';
import { ActionButton } from '@weasel-js/ui/components/ActionButton';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Button } from '@weasel-js/ui/components/Button';
import { MenuBar } from '@weasel-js/ui/components/MenuBar';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { Select } from '@weasel-js/ui/components/Select';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { useState } from 'react';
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

test('a consumer footer keeps its state as lab readouts come and go', () => {
  function Counter() {
    const [count, setCount] = useState(0);
    return (
      <button type="button" onClick={() => setCount(count + 1)}>
        Count {count}
      </button>
    );
  }
  const page = (readout: boolean) => (
    <Lab
      footer={
        <>
          <Counter />
          <span>Bench</span>
        </>
      }
      labChrome={readout ? [{ id: 'status', region: 'footer', item: { text: 'Idle' } }] : []}
    />
  );
  const { rerender } = renderWithIcons(page(false));
  fireEvent.click(screen.getByRole('button', { name: 'Count 0' }));
  rerender(page(true));
  expect(screen.getByText('Idle')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Count 1' })).toBeDefined();
  rerender(page(false));
  expect(screen.getByRole('button', { name: 'Count 1' })).toBeDefined();
});

test('a readout takes up precisely no footer space while it draws nothing', () => {
  const page = (visible: boolean) => (
    <Lab
      labChrome={[{ id: 'readout', region: 'footer', render: () => (visible ? 'Idle' : null) }]}
    />
  );
  const { container, rerender } = renderWithIcons(page(false));
  const height = () => container.querySelector('.lk-shell-footer')?.getBoundingClientRect().height;
  expect(height()).toBe(0);
  rerender(page(true));
  expect(height()).toBeGreaterThan(0);
});

describe("a lab takes the body's margin only when it is the page", () => {
  const margin = () => getComputedStyle(document.body).marginTop;
  const settled = async () => {
    await frame();
    await frame();
  };

  test('keeps the host margin with content before or after a viewport-height shell', async () => {
    // The host is what gives the body its margin, so it outlasts the shell's unmount.
    const container = document.body.appendChild(document.createElement('div'));
    container.className = 'lk-shell-margin-host';
    const shell = <LabShell title="Bench">Trial</LabShell>;
    const { rerender, unmount } = renderWithIcons(shell, { container });
    expect(margin()).toBe('0px');
    const intro = <div>Introduction</div>;
    rerender(
      <>
        {intro}
        {shell}
      </>,
    );
    await settled();
    expect(margin()).toBe('8px');
    rerender(
      <>
        {shell}
        {intro}
      </>,
    );
    await settled();
    expect(margin()).toBe('8px');
    rerender(shell);
    await settled();
    expect(margin()).toBe('0px');
    unmount();
    expect(margin()).toBe('8px');
  });

  test('a full-page shell inside a shadow root resets its document margin', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    host.className = 'lk-shell-margin-host';
    try {
      const shadow = host.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = '.lk-shell { height: 100dvh; }';
      const container = document.createElement('div');
      shadow.append(style, container);
      const { unmount } = renderWithIcons(<LabShell title="Bench">Trial</LabShell>, { container });
      await settled();
      expect(margin()).toBe('0px');
      unmount();
      expect(margin()).toBe('8px');
    } finally {
      host.remove();
    }
  });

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

test("the header's controls share one height and one middle", () => {
  renderWithIcons(
    <div className="lk-shell-frame lk-shell-frame--wide">
      <LabShell
        title="My Lab"
        header={
          <>
            <Button>Add</Button>
            <SegmentedBar
              aria-label="Mode"
              items={[
                { value: 'a', label: 'A' },
                { value: 'b', label: 'B' },
              ]}
              value="a"
              onChange={() => {}}
            />
            <Select
              aria-label="Font"
              width="fit"
              selectedKey="oswald"
              options={[{ value: 'oswald', label: 'Oswald' }]}
            />
            <Bar label="Actions" roving>
              <Bar.Group>
                <ActionButton label="Undo" onPress={() => {}} />
              </Bar.Group>
            </Bar>
          </>
        }
      >
        body
      </LabShell>
    </div>,
  );
  const boxes = [
    screen.getByRole('button', { name: 'Add' }),
    screen.getByRole('radiogroup', { name: 'Mode' }),
    screen.getByRole('button', { name: /Font/ }),
    screen.getByRole('button', { name: 'Undo' }),
  ].map((el) => el.getBoundingClientRect());
  const heights = boxes.map((box) => Math.round(box.height * 2) / 2);
  const middles = boxes.map((box) => Math.round((box.top + box.height / 2) * 2) / 2);
  expect(heights).toEqual(heights.map(() => heights[0]));
  expect(middles).toEqual(middles.map(() => middles[0]));
});

const MENUS = pref.group(
  '',
  Object.fromEntries(
    ['Lab', 'Edit', 'View', 'Trial', 'Window', 'Arrange', 'Help'].map((name) => [
      name.toLowerCase(),
      pref.group(name, { on: pref.boolean('On', false) }, { as: 'menu' }),
    ]),
  ),
);

test('every action and menu stays inside the header at phone width', async () => {
  const { container } = renderWithIcons(
    <div className="lk-shell-frame lk-shell-frame--phone">
      <ActionsProvider>
        <LabShell
          title="A lab with a long title"
          menuBar={<MenuBar schema={MENUS} label="Menus" />}
          header={['Add trial', 'Reset all', 'Snapshot', 'Export', 'Share', 'Settings'].map(
            (label) => <Button key={label}>{label}</Button>,
          )}
        >
          body
        </LabShell>
      </ActionsProvider>
    </div>,
  );
  await frame();
  const header = (
    container.querySelector('.lk-shell-header') as HTMLElement
  ).getBoundingClientRect();
  const controls = [
    ...screen.getAllByRole('button').filter((b) => b.closest('.lk-shell-header-actions')),
    ...screen.getAllByRole('menuitem'),
  ];
  expect(controls.length).toBeGreaterThan(10);
  for (const control of controls) {
    const box = control.getBoundingClientRect();
    expect(box.left, control.textContent ?? '').toBeGreaterThanOrEqual(header.left - 0.5);
    expect(box.right, control.textContent ?? '').toBeLessThanOrEqual(header.right + 0.5);
    expect(box.top, control.textContent ?? '').toBeGreaterThanOrEqual(header.top - 0.5);
    expect(box.bottom, control.textContent ?? '').toBeLessThanOrEqual(header.bottom + 0.5);
  }
});

/** The condition LabShell.less gives `height: 100cqb`, read from the loaded sheets. */
function containerHeightCondition(): string {
  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      if (!(rule instanceof CSSContainerRule)) continue;
      for (const inner of rule.cssRules) {
        if (
          inner instanceof CSSStyleRule &&
          inner.selectorText === '.lk-shell' &&
          inner.style.height === '100cqb'
        )
          return rule.conditionText;
      }
    }
  }
  throw new Error('no container rule sizes .lk-shell');
}

test("takes a size container's height, and leaves the viewport's to a shell with none", () => {
  const condition = containerHeightCondition();
  const probe = document.createElement('style');
  probe.textContent = `@container ${condition} { .lk-shell-probe { --lk-probe: on; } }`;
  document.head.append(probe);
  try {
    const { container } = renderWithIcons(
      <>
        <div className="lk-shell-sized">
          <LabShell title="in">x</LabShell>
          <i className="lk-shell-probe" />
        </div>
        <div className="lk-shell-unsized">
          <LabShell title="out">x</LabShell>
          <i className="lk-shell-probe" />
        </div>
      </>,
    );
    const [inside, outside] = container.querySelectorAll<HTMLElement>('.lk-shell-probe');
    const matched = (el: HTMLElement) => getComputedStyle(el).getPropertyValue('--lk-probe').trim();
    expect(inside && matched(inside)).toBe('on');
    expect(outside && matched(outside)).toBe('');
    const shell = container.querySelector('.lk-shell-sized .lk-shell') as HTMLElement;
    expect(shell.getBoundingClientRect().height).toBe(300);
  } finally {
    probe.remove();
  }
});
