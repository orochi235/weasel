import { afterEach, expect, it } from 'vitest';
import { trackElement } from './elementRoots';

afterEach(() => document.body.replaceChildren());

const mutations = () => new Promise<void>((resolve) => queueMicrotask(resolve));

it('tells of an element whose parent leaves the document and comes back', async () => {
  const parent = document.body.appendChild(document.createElement('section'));
  const el = parent.appendChild(document.createElement('div'));
  const seen: (Element | null)[] = [];
  const tracking = trackElement(() => el, (next) => seen.push(next));
  tracking.sync();
  expect(seen).toEqual([el]);
  parent.remove();
  await mutations();
  expect(seen).toEqual([el, el]);
  document.body.append(parent);
  await mutations();
  expect(seen).toEqual([el, el, el]);
  tracking.stop();
});

it('says nothing for a mutation that leaves the element where it was', async () => {
  const el = document.body.appendChild(document.createElement('div'));
  const seen: (Element | null)[] = [];
  const tracking = trackElement(() => el, (next) => seen.push(next));
  tracking.sync();
  document.body.appendChild(document.createElement('p'));
  await mutations();
  expect(seen).toEqual([el]);
  tracking.stop();
});
