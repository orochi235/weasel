import type { Meta, StoryObj } from '@weasel-js/forge';
import { useState } from 'react';
import { readAnchorFields, writeAnchorField, type AnchorField, type AnchorSet, type NumberEntry, type PenAnchor } from '@weasel-js/geom';
import { AnchorFields, type AnchorFieldsProps } from '@weasel-js/ui-canvas/components/inspector/AnchorFields';

const meta: Meta<typeof AnchorFields> = {
  title: 'ui-canvas/inspector/AnchorFields',
  component: AnchorFields,
};
export default meta;
type Story = StoryObj<typeof AnchorFields>;

const POINTS = { pt: 1, in: 72, mm: 72 / 25.4 };

/** Fields over stand-in anchors, read and written through geom's `readAnchorFields` and `writeAnchorField` the
 *  way a canvas does: a field reads Mixed where the anchors disagree, `+=` moves each by the amount, moving an
 *  anchor carries its handles, and a handle's point and its angle and length are one handle read two ways. */
function Stand({ anchors: initial, ...args }: AnchorFieldsProps & { anchors: readonly PenAnchor[] }) {
  const [set, setSet] = useState<AnchorSet>(() => ({ anchors: [structuredClone([...initial])], closed: [false] }));
  const all = set.anchors[0]!.map((_, i) => i);
  const values = readAnchorFields(set, all);
  const write = (field: AnchorField, entry: NumberEntry) => setSet((now) => {
    const next = structuredClone(now);
    return writeAnchorField(next, all, field, entry) ? next : now;
  });
  return <AnchorFields accepts={POINTS} unit="pt" {...args} fields={{ values, write }} />;
}

/** Two anchors on one horizontal: Y reads one number, X reads Mixed. Type
 *  `+=10` into X to move both, or `1in` into Y. */
export const SeveralAnchors: Story = {
  render: (args) => <Stand {...args} anchors={[{ x: 100, y: 120 }, { x: 160, y: 120 }]} />,
};

/** One anchor with both handles. The Handles toggle switches them between
 *  points and angle and length. */
export const OneAnchor: Story = {
  render: (args) => (
    <Stand {...args} anchors={[{
      x: 100, y: 100, inHandle: { x: 80, y: 110 }, outHandle: { x: 130, y: 90 },
    }]} />
  ),
};
