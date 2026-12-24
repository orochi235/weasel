import type { Meta, StoryObj } from '@weasel-js/forge';
import { useState } from 'react';
import { pref, type PrefLeaf } from '@weasel-js/prefs';
import { METRIC_MM, type Quantity } from '@weasel-js/quantity';
import { PrefControl } from '@weasel-js/ui/components/Prefs';
import { PropertyField } from '@weasel-js/ui/components/Properties';

const meta: Meta<typeof PropertyField> = { title: 'ui/Properties/QuantityField', component: PropertyField };
export default meta;

const MARGIN: PrefLeaf = pref.quantity('Margin', { value: 12, unit: 'mm' }, METRIC_MM, { min: 0, max: 1000 });

/** The value stays in the unit it was given in; picking another keeps the length and changes the number. */
export const HeldInItsUnit: StoryObj<typeof PropertyField> = {
  render: function HeldInItsUnitStory() {
    const [value, setValue] = useState<Quantity>({ value: 12, unit: 'mm' });
    return (
      <div style={{ width: 280 }}>
        <PrefControl pref={MARGIN} value={value} onChange={(next) => setValue(next as Quantity)} />
        <code>{JSON.stringify(value)}</code>
      </div>
    );
  },
};
