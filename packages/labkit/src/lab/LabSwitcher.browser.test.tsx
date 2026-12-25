import '@weasel-js/theme/tokens.css';
import '../styles.less';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { LabShell, useCurrentPage } from '@weasel-js/labkit';
import { afterEach, expect, test } from 'vitest';

// The menu sits under the shell's title, so what it inherits from the title is
// cascade, which only a real browser computes.

afterEach(cleanup);

const PAGES = [
  { href: '/corpus', label: 'Wall' },
  { href: '/stats', label: 'Dashboard' },
];

test('only the open page is bold in the shell title menu', () => {
  render(
    <LabShell title="corpus" pages={PAGES} path="/corpus">
      <p>body</p>
    </LabShell>,
  );
  fireEvent.click(screen.getByRole('button', { name: /corpus/ }));
  const weight = (name: string) =>
    Number(getComputedStyle(screen.getByRole('menuitem', { name })).fontWeight);
  expect(weight('Wall')).toBeGreaterThan(weight('Dashboard'));
});

// jsdom has no Navigation API, which is how a router's push is heard.
test("follows a router's pushState and replaceState while mounted", () => {
  const start = window.location.href;
  const routes = [
    { href: '#/dev/tools', label: 'Tools' },
    { href: '#/dev/registry', label: 'Registry' },
  ];
  window.history.replaceState(null, '', '#/dev/tools');
  try {
    const { result } = renderHook(() => useCurrentPage(routes));
    expect(result.current).toBe(0);
    act(() => window.history.pushState(null, '', '#/dev/registry'));
    expect(result.current).toBe(1);
    act(() => window.history.replaceState(null, '', '#/dev/tools'));
    expect(result.current).toBe(0);
  } finally {
    window.history.replaceState(null, '', start);
  }
});
