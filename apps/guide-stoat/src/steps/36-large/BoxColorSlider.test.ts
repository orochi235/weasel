import { expect, it } from 'vitest';
import { ID, createFirstScene } from './document';
import { boxColorOf } from './BoxColorSlider';
import { BOX_COLORS } from './edits';

it('says the swatch a drag is previewing, not the stored one, until the drag ends', () => {
  const scene = createFirstScene();
  expect(boxColorOf(scene, ID.start)).toMatchObject({ value: 0, valueText: BOX_COLORS[0] });
  expect(boxColorOf(scene, ID.start, 3)).toMatchObject({ value: 3, valueText: BOX_COLORS[3] });
  expect(boxColorOf(scene, ID.start, -1)).toMatchObject({ value: -1, valueText: 'A fill outside the palette' });
  expect(boxColorOf(scene, ID.start, null)).toMatchObject({ value: 0, valueText: BOX_COLORS[0] });
});
