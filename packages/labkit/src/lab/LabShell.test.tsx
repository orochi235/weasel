import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { LabShell } from './LabShell';

describe('LabShell', () => {
  test('renders title in header', () => {
    render(<LabShell title="My Lab">body</LabShell>);
    expect(screen.getByRole('heading', { name: 'My Lab' })).toBeInTheDocument();
  });

  test('renders children in body', () => {
    render(<LabShell title="t">body content</LabShell>);
    expect(screen.getByText('body content')).toBeInTheDocument();
  });

  test('renders header slot when provided', () => {
    render(
      <LabShell title="t" header={<button type="button">action</button>}>
        body
      </LabShell>,
    );
    expect(screen.getByRole('button', { name: 'action' })).toBeInTheDocument();
  });

  test('draws a footer or header action of 0 inside its own region, and none for false or empty', () => {
    const { container, rerender } = render(
      <LabShell title="t" footer={0} header={0}>
        body
      </LabShell>,
    );
    expect(container.querySelector('.lk-shell-footer')?.textContent).toBe('0');
    expect(container.querySelector('.lk-shell-header-actions')?.textContent).toBe('0');
    expect(container.querySelector('.lk-shell-body')?.nextSibling).toBe(
      container.querySelector('.lk-shell-footer'),
    );
    rerender(
      <LabShell title="t" footer={false} header="">
        body
      </LabShell>,
    );
    expect(container.querySelector('.lk-shell-footer')).toBeNull();
    expect(container.querySelector('.lk-shell-header-actions')).toBeNull();
    expect(container.querySelector('.lk-shell')?.textContent).toBe('tbody');
  });

  test('renders no header bar when bar is false', () => {
    render(
      <LabShell title="My Lab" bar={false} header={<button type="button">action</button>}>
        body
      </LabShell>,
    );
    expect(screen.queryByRole('banner')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'My Lab' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'action' })).toBeNull();
    expect(screen.getByText('body')).toBeInTheDocument();
  });

  test("marks a shell without its bar as bare, which leaves the page's body margin alone", () => {
    const { container, rerender } = render(<LabShell title="t">x</LabShell>);
    expect(container.querySelector('.lk-shell')?.classList.contains('lk-shell--bare')).toBe(false);
    rerender(
      <LabShell title="t" bar={false}>
        x
      </LabShell>,
    );
    expect(container.querySelector('.lk-shell')?.classList.contains('lk-shell--bare')).toBe(true);
  });

  test('stamps the requested mode under the interstellar theme', () => {
    const { container } = render(
      <LabShell title="t" mode="light">
        x
      </LabShell>,
    );
    const root = container.firstChild as HTMLElement;
    expect(root.getAttribute('data-wzl-theme')).toBe('interstellar');
    expect(root.getAttribute('data-wzl-mode')).toBe('light');
  });

  test('resolves mode="auto" to a concrete mode', () => {
    const { container } = render(<LabShell title="t">x</LabShell>);
    const root = container.firstChild as HTMLElement;
    expect(root.getAttribute('data-wzl-mode')).toMatch(/^(light|dark)$/);
  });

  // The overlays weasel-ui ships default to the nearest portal host, and
  // `.lk-root` is where labkit's element defaults live — not the themed
  // wrapper above it.
  test('marks lk-root as the portal host for overlays', () => {
    const { container } = render(<LabShell title="t">x</LabShell>);
    expect(container.querySelector('.lk-root')?.hasAttribute('data-wzl-portal-host')).toBe(true);
  });

  test('holds the document title while mounted when asked to', () => {
    document.title = 'before';
    const { unmount } = render(
      <LabShell title="t" documentTitle="Page title">
        x
      </LabShell>,
    );
    expect(document.title).toBe('Page title');
    unmount();
    expect(document.title).toBe('before');
  });

  test('leaves the document title alone by default', () => {
    document.title = 'before';
    render(<LabShell title="t">x</LabShell>);
    expect(document.title).toBe('before');
  });

  test('hands the title between overlapping shells in either release order', () => {
    for (const first of ['a', 'b'] as const) {
      document.title = 'before';
      const a = render(
        <LabShell title="t" documentTitle="A">
          x
        </LabShell>,
      );
      const b = render(
        <LabShell title="t" documentTitle="B">
          x
        </LabShell>,
      );
      expect(document.title).toBe('B');
      (first === 'a' ? a : b).unmount();
      expect(document.title).toBe(first === 'a' ? 'B' : 'A');
      (first === 'a' ? b : a).unmount();
      expect(document.title).toBe('before');
    }
  });

  test('a covered shell retitled keeps its place under the newer one', () => {
    document.title = 'before';
    const a = render(
      <LabShell title="t" documentTitle="A">
        x
      </LabShell>,
    );
    const b = render(
      <LabShell title="t" documentTitle="B">
        x
      </LabShell>,
    );
    a.rerender(
      <LabShell title="t" documentTitle="A2">
        x
      </LabShell>,
    );
    expect(document.title).toBe('B');
    b.rerender(
      <LabShell title="t" documentTitle="B2">
        x
      </LabShell>,
    );
    expect(document.title).toBe('B2');
    b.unmount();
    expect(document.title).toBe('A2');
    a.unmount();
    expect(document.title).toBe('before');
  });
});
