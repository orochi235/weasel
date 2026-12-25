import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { IndexEntry } from '../story/types';
import { crumbTitle } from './Crumbs';

afterEach(cleanup);

const entry: IndexEntry = {
  id: 'components-forms-inputs-sliders--a-rather-long-story-name',
  title: 'Components/Forms/Inputs/Sliders',
  name: 'A rather long story name',
  exportName: 'Long',
  file: '/sliders.stories.tsx',
};

/** The breadcrumb as a trial's title bar holds it, in a bar `width` px wide. */
function mount(width: number) {
  const { title, renderTitle } = crumbTitle(entry);
  return render(
    <div style={{ display: 'flex', width, font: '13px sans-serif' }}>
      <button type="button">before</button>
      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
        {renderTitle!(title ?? '', { config: {} } as never)}
      </span>
    </div>,
  );
}

const inside = (el: Element, box: DOMRect) => {
  const r = el.getBoundingClientRect();
  return r.left >= box.left - 0.5 && r.right <= box.right + 0.5;
};

test('a narrow title keeps the story’s name in view, its folders giving way first', () => {
  const { container } = mount(260);
  const row = container.querySelector('.fg-crumbs')!;
  const box = row.getBoundingClientRect();
  const here = container.querySelector('.fg-crumbs__here')!;
  expect(box.right).toBeLessThanOrEqual(260.5 + container.firstElementChild!.getBoundingClientRect().left);
  expect(inside(here, box)).toBe(true);
  expect(here.getBoundingClientRect().width).toBeGreaterThan(here.scrollWidth * 0.9);
  expect(row.getAttribute('title')).toBe('Components > Forms > Inputs > Sliders > A rather long story name');
});

test('each folder step tabbed to is inside the title’s box', async () => {
  const { container } = mount(260);
  const row = container.querySelector('.fg-crumbs')!;
  const steps = [...container.querySelectorAll('.fg-crumbs__step')];
  expect(steps.length).toBe(4);
  (container.querySelector('button') as HTMLButtonElement).focus();
  for (const step of steps) {
    await userEvent.tab();
    expect(document.activeElement).toBe(step);
    expect(inside(step, row.getBoundingClientRect())).toBe(true);
    expect(step.getBoundingClientRect().width).toBeGreaterThan(step.scrollWidth * 0.9);
  }
});
