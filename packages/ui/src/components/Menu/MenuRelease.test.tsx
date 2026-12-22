import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';

afterEach(() => { cleanup(); document.body.replaceChildren(); });

it('disarms a release-runs menu on a release outside it that another surface keeps from bubbling', () => {
  const ran: string[] = [];
  const entries: MenuEntry[] = [{ kind: 'item', key: 'a', label: 'A', keepOpen: true, run: () => { ran.push('a'); } }];
  const surface = document.createElement('div');
  surface.addEventListener('pointerup', (e) => e.stopPropagation());
  document.body.append(surface);
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'pointer' }} close={() => {}} releasePointer={0} />);
  fireEvent.pointerUp(surface);
  fireEvent.pointerUp(screen.getByRole('menuitem', { name: 'A' }));
  expect(ran).toEqual([]);
});
