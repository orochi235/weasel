import '@weasel-js/theme/tokens.css';
import './Stoat.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { asNodeId, createScene } from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';
import { SelectionList, listedOf } from './SelectionList';

type StoatScene = ReturnType<typeof createScene<StoatData, StoatLayer>>;

afterEach(cleanup);

function List({ scene }: { scene: StoatScene }) {
  const selection = useSelection({ scene, mode: 'multiple', order: () => listedOf(scene).map((n) => n.id) });
  return <SelectionList scene={scene} selection={selection} pages={[]} />;
}

it('cuts a long box label short with an ellipsis, and keeps the page name whole, at the narrowest sidebar', () => {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  const long = 'A box label far too long to fit beside its page name in the narrowest sidebar';
  scene.update(asNodeId(`${ID.start}-label`), { data: { role: 'label', text: long } });
  // The narrowest the seam lets the panels be.
  render(<div className="stoat-side" style={{ width: 200 }}><List scene={scene} /></div>);
  const name = screen.getByText(long);
  const row = name.closest<HTMLElement>('[role="option"]')!;
  const page = row.querySelector<HTMLElement>('.stoat-list-page')!;
  expect(getComputedStyle(name).textOverflow).toBe('ellipsis');
  expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
  const [rowBox, pageBox] = [row.getBoundingClientRect(), page.getBoundingClientRect()];
  expect(pageBox.width).toBeGreaterThan(0);
  expect(pageBox.left).toBeGreaterThanOrEqual(rowBox.left);
  expect(pageBox.right).toBeLessThanOrEqual(rowBox.right);
  expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
});
