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

const WIDTHS = [110, 160, 220, 320];

/** In a property row, the unit shows whole at every width: the number narrows, then the pair takes a line under the label. */
export const InRows: StoryObj<typeof PropertyField> = {
  render: function InRowsStory() {
    const [value, setValue] = useState<Quantity>({ value: 12, unit: 'mm' });
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        {WIDTHS.map((width) => (
          <div key={width} style={{ width, outline: '1px dashed var(--wzl-border)' }}>
            {(['inline', 'stacked'] as const).map((layout) => (
              <PropertyField
                key={layout}
                layout={layout}
                kind="quantity"
                label="Margin"
                value={value.value}
                unit={value.unit}
                units={['mm', 'cm', 'm', 'km']}
                onChange={(next) => setValue({ ...value, value: next })}
                onUnitChange={(unit) => setValue({ ...value, unit })}
              />
            ))}
          </div>
        ))}
      </div>
    );
  },
};
