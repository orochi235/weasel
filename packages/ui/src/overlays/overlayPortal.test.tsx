import { describe, expect, it, vi } from 'vitest';
import { useRef, type ReactNode } from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import { Callout } from '../components/Callout';
import { ComboBox } from '../components/ComboBox';
import { Dialog } from '../components/Dialog';
import { Select } from '../components/Select';
import { Tooltip, TooltipTrigger } from '../components/Tooltip';
import { Popover } from '../components/Popover';
import { createPortal } from 'react-dom';
import { OverlayPortalProvider, useOverlayPortal, useReactAriaPortalTarget } from './portalHost';
import { renderWithIcons } from '../testing/withIcons';

/**
 * A portalled overlay has to land inside the element the theme was applied
 * to, or every `--wzl-*` it reads resolves to nothing. jsdom resolves
 * neither `var()` nor `color-mix()`, so these assert the DOM relationship —
 * which element the overlay actually mounted into — as the proxy for the
 * visual result.
 */
const OPTIONS = [
  { value: 'r', label: 'Red' },
  { value: 'g', label: 'Green' },
];

function Themed({ children }: { children: React.ReactNode }) {
  return (
    <div data-wzl-theme="interstellar" data-wzl-mode="dark" data-testid="themed">
      {children}
    </div>
  );
}

/** The themed element the overlay ended up inside, or null for the body. */
function host(): Element | null {
  const overlay = document.querySelector('[data-weasel-overlay]');
  if (!overlay) throw new Error('no overlay rendered');
  return overlay.closest('[data-wzl-theme]');
}

describe('overlays portal into the nearest themed ancestor', () => {
  it('Select popover', () => {
    renderWithIcons(<Themed><Select label="Color" options={OPTIONS} /></Themed>);
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Color/ })); });
    expect(host()).toBe(screen.getByTestId('themed'));
  });

  it('ComboBox popover', () => {
    renderWithIcons(<Themed><ComboBox label="Color" options={OPTIONS} /></Themed>);
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Show options/ })); });
    expect(host()).toBe(screen.getByTestId('themed'));
  });

  it('Dialog overlay', () => {
    renderWithIcons(<Themed><Dialog open title="Hi" onOpenChange={() => {}}>body</Dialog></Themed>);
    expect(host()).toBe(screen.getByTestId('themed'));
  });

  it('Callout popover', () => {
    renderWithIcons(
      <Themed>
        <Callout open anchorRect={{ x: 0, y: 0, width: 10, height: 10 }} aria-label="c">
          body
        </Callout>
      </Themed>,
    );
    expect(host()).toBe(screen.getByTestId('themed'));
  });

  it('Tooltip bubble', () => {
    renderWithIcons(
      <Themed>
        <TooltipTrigger open delay={0}>
          <button type="button">trigger</button>
          <Tooltip>hint</Tooltip>
        </TooltipTrigger>
      </Themed>,
    );
    expect(host()).toBe(screen.getByTestId('themed'));
  });

  it('finds the innermost themed ancestor, not the outermost', () => {
    renderWithIcons(
      <div data-wzl-theme="outer" data-wzl-mode="light">
        <div data-wzl-theme="inner" data-wzl-mode="dark" data-testid="inner">
          <Dialog open title="Hi">body</Dialog>
        </div>
      </div>,
    );
    expect(host()).toBe(screen.getByTestId('inner'));
  });

  it('honors an explicit host element opted in with data-wzl-portal-host', () => {
    renderWithIcons(
      <div data-wzl-theme="outer" data-wzl-mode="light">
        <div data-wzl-portal-host="" data-testid="opted">
          <Dialog open title="Hi">body</Dialog>
        </div>
      </div>,
    );
    const overlay = document.querySelector('[data-weasel-overlay]')!;
    expect(overlay.closest('[data-testid="opted"]')).toBe(screen.getByTestId('opted'));
  });
});

describe('consumers can override where an overlay portals', () => {
  it('a portalContainer prop wins over the themed ancestor', () => {
    const elsewhere = document.createElement('div');
    elsewhere.setAttribute('data-testid', 'elsewhere');
    document.body.appendChild(elsewhere);
    renderWithIcons(
      <Themed>
        <Dialog open title="Hi" portalContainer={elsewhere}>body</Dialog>
      </Themed>,
    );
    expect(document.querySelector('[data-weasel-overlay]')?.closest('[data-testid="elsewhere"]')).toBe(
      elsewhere,
    );
    elsewhere.remove();
  });

  it('portalContainer={null} sends it to the body', () => {
    renderWithIcons(
      <Themed>
        <Dialog open title="Hi" portalContainer={null}>body</Dialog>
      </Themed>,
    );
    expect(host()).toBeNull();
  });

  it('portalContainer={null} sends it to the body from inside another overlay', () => {
    renderWithIcons(
      <Themed>
        <Dialog open title="Hi">
          <Select label="Color" options={OPTIONS} portalContainer={null} />
        </Dialog>
      </Themed>,
    );
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Color/ })); });
    expect(screen.getByRole('listbox').closest('[data-wzl-theme]')).toBeNull();
  });

  it('a nested overlay portals into the themed ancestor too', () => {
    renderWithIcons(
      <Themed>
        <Dialog open title="Hi">
          <Select label="Color" options={OPTIONS} />
        </Dialog>
      </Themed>,
    );
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Color/ })); });
    expect(screen.getByRole('listbox').closest('[data-wzl-theme]')).toBe(screen.getByTestId('themed'));
  });

  it('OverlayPortalProvider sets the container for a whole subtree', () => {
    const elsewhere = document.createElement('div');
    document.body.appendChild(elsewhere);
    renderWithIcons(
      <Themed>
        <OverlayPortalProvider container={elsewhere}>
          <Dialog open title="Hi">body</Dialog>
        </OverlayPortalProvider>
      </Themed>,
    );
    expect(elsewhere.querySelector('[data-weasel-overlay]')).not.toBeNull();
    elsewhere.remove();
  });
});

describe('the portal host lookup', () => {
  it('finds a theme applied after mount to an ancestor the anchor already had', async () => {
    const tree = (open: boolean) => (
      <div data-testid="plain">
        <TooltipTrigger open={open} delay={0}>
          <button type="button">trigger</button>
          <Tooltip>hint</Tooltip>
        </TooltipTrigger>
      </div>
    );
    const { rerender } = renderWithIcons(tree(false));
    const plain = screen.getByTestId('plain');
    plain.setAttribute('data-wzl-theme', 'interstellar');
    await act(async () => { await Promise.resolve(); });
    rerender(tree(true));
    expect(host()).toBe(plain);
  });

  it('walks the ancestors once per mount, not once per render', () => {
    const closest = vi.spyOn(Element.prototype, 'closest');
    const lookups = () => closest.mock.calls.filter(([selector]) => selector.includes('data-wzl-portal-host')).length;
    const tree = (n: number) => (
      <Themed>
        <TooltipTrigger delay={0}>
          <button type="button">{`trigger ${n}`}</button>
          <Tooltip>hint</Tooltip>
        </TooltipTrigger>
      </Themed>
    );
    const { rerender } = renderWithIcons(tree(0));
    const atMount = lookups();
    for (let n = 1; n <= 5; n++) rerender(tree(n));
    expect(lookups()).toBe(atMount);
    closest.mockRestore();
  });
});

/** What `useOverlayPortal().provide` does for an overlay's content: React Aria's portal provider, set to `into`. */
function ProvidedBy({ into, children }: { into: Element; children: ReactNode }) {
  const { anchor, provide, ready } = useOverlayPortal(into);
  return <>{anchor}{ready ? provide(children) : null}</>;
}

function BarePopover() {
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={trigger} type="button">t</button>
      <Popover triggerRef={trigger} open aria-label="p">inner</Popover>
    </>
  );
}

describe('a bare Popover under two portal providers', () => {
  it('portals into the nearer, an OverlayPortalProvider inside an overlay', () => {
    const outer = document.body.appendChild(document.createElement('div'));
    const inner = document.body.appendChild(document.createElement('div'));
    try {
      renderWithIcons(
        <ProvidedBy into={outer}>
          <OverlayPortalProvider container={inner}>
            <BarePopover />
          </OverlayPortalProvider>
        </ProvidedBy>,
      );
      expect(inner.querySelector('.react-aria-Popover')).not.toBeNull();
      expect(outer.querySelector('.react-aria-Popover')).toBeNull();
    } finally {
      outer.remove();
      inner.remove();
    }
  });
});

function BodyTarget({ seen }: { seen: (target: Element | null) => void }) {
  seen(useReactAriaPortalTarget());
  return null;
}

function SaysBody({ seen }: { seen: (target: Element | null) => void }) {
  const { anchor, provide, ready } = useOverlayPortal(null);
  return <>{anchor}{ready ? provide(<BodyTarget seen={seen} />) : null}</>;
}

describe('an overlay told to portal to the body', () => {
  it("portals to the body of the document it is rendered in, an iframe's", () => {
    const iframe = document.body.appendChild(document.createElement('iframe'));
    const inner = iframe.contentDocument!;
    const targets: (Element | null)[] = [];
    try {
      renderWithIcons(<>{createPortal(<SaysBody seen={(t) => targets.push(t)} />, inner.body)}</>);
      expect(targets.length).toBeGreaterThan(0);
      expect(targets.every((t) => t === inner.body)).toBe(true);
    } finally {
      iframe.remove();
    }
  });
});
