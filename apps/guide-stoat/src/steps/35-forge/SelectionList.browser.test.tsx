import '@weasel-js/theme/tokens.css';
import './Stoat.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { WeaselProvider, asNodeId, placedPagesOf } from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import { SelectionList } from '../27-clipboard/SelectionList';
import { labelData } from '../26-text/label';
import { ID, createFirstScene } from './document';

afterEach(cleanup);

const LONG = 'A box whose label runs on for a whole sentence, well past the width of the sidebar';

function List({ scene }: { scene: ReturnType<typeof createFirstScene> }) {
  const selection = useSelection({ scene, mode: 'multiple' });
  return <SelectionList scene={scene} selection={selection} pages={placedPagesOf(scene)} />;
}

it("cuts a long name short in Chapter 35's Boxes list, with its page's name still in view", () => {
  const scene = createFirstScene();
  scene.untracked(() => scene.update(asNodeId(`${ID.start}-label`), { data: labelData(LONG) }));
  const view = render(
    <WeaselProvider><div style={{ width: 260 }}><List scene={scene} /></div></WeaselProvider>,
  );
  const row = [...view.container.querySelectorAll('.stoat-list-row')]
    .find((el) => el.firstElementChild!.textContent === LONG)!;
  const [name, pageName] = [...row.children] as HTMLElement[];
  const bounds = row.closest('[role="option"]')!.getBoundingClientRect();
  expect(pageName.getBoundingClientRect().right).toBeLessThanOrEqual(bounds.right);
  expect(pageName.scrollWidth).toBeLessThanOrEqual(pageName.clientWidth);
  expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
  expect(name.getBoundingClientRect().right).toBeLessThanOrEqual(pageName.getBoundingClientRect().left);
});
