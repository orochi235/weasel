import { decimal } from '@weasel-js/quantity';
import type { EffectKind, EffectListItem } from '@weasel-js/ui/components/EffectList';
import { PropertyField, PropertyList, Subpanel } from '@weasel-js/ui/components/Properties';

/**
 * The speech-bubble tails the TintList story edits. Not a stories file — the
 * name has no .stories. suffix, so the story glob skips it.
 */
export type TailShape = 'classic' | 'bubbles' | 'lightning' | 'wavy';

/** One tail's settings, held with its card so they outlive its editor. */
export interface TailSettings {
  angle: number;
  outAngle: number;
  arc: number;
  size: number;
  bubbleDiameter: number;
  count: number;
  gap: number;
  radial: number;
}

/** A card in the TintList story: its kind is its shape. */
export interface Tail extends EffectListItem {
  kind: TailShape;
  settings: TailSettings;
}

/** Each shape's card label and tint, by the theme's tint list. */
export const TAIL_KINDS: Record<TailShape, EffectKind> = {
  classic: { label: 'Classic', color: 0 },
  bubbles: { label: 'Bubbles', color: 1 },
  wavy: { label: 'Wavy', color: 2 },
  lightning: { label: 'Lightning', color: 3 },
};

const SHAPES = (Object.keys(TAIL_KINDS) as TailShape[]).map((value) => ({ value, label: value }));

const DEFAULT_SETTINGS: TailSettings = {
  angle: 115,
  outAngle: 0,
  arc: 0,
  size: 60,
  bubbleDiameter: 30,
  count: 3,
  gap: 0.16,
  radial: 0,
};

/** A new tail of `kind`, named for it, with the default settings. */
export function createTail(id: string, kind: TailShape): Tail {
  return { id, kind, name: kind, on: true, settings: DEFAULT_SETTINGS };
}

/**
 * One tail's editor body — `pack="pairs"` plus a Subpanel for the shape's own
 * parameters. Controlled: every edit goes to `onChange`, so closing the card
 * loses nothing.
 */
export function TailBody({ tail, onChange }: { tail: Tail; onChange(next: Tail): void }) {
  const { settings } = tail;
  const edit = (patch: Partial<TailSettings>): void => onChange({ ...tail, settings: { ...settings, ...patch } });
  const reshape = (kind: TailShape): void =>
    onChange({ ...tail, kind, name: tail.name === tail.kind ? kind : tail.name });

  return (
    <PropertyList pack="pairs">
      <PropertyField
        kind="enum"
        label="Shape"
        value={tail.kind}
        onChange={(v) => reshape(v as TailShape)}
        options={SHAPES}
      />
      <PropertyField
        kind="number"
        control="slider"
        label="Angle"
        value={settings.angle}
        min={0}
        max={359}
        unit="°"
        onChange={(angle) => edit({ angle })}
      />
      <PropertyField
        kind="number"
        control="slider"
        label="Tip angle"
        value={settings.outAngle}
        min={-90}
        max={90}
        unit="°"
        onChange={(outAngle) => edit({ outAngle })}
      />
      <PropertyField
        kind="number"
        control="slider"
        label="Bend"
        value={settings.arc}
        min={-1}
        max={1}
        step={0.02}
        display={decimal({ places: 2 })}
        onChange={(arc) => edit({ arc })}
      />
      <PropertyField
        kind="number"
        control="slider"
        label="Length"
        value={settings.size}
        min={8}
        max={220}
        step={0.5}
        unit="px"
        onChange={(size) => edit({ size })}
      />
      {tail.kind === 'bubbles' && <BubblesSubpanel settings={settings} edit={edit} />}
    </PropertyList>
  );
}

function BubblesSubpanel({ settings, edit }: { settings: TailSettings; edit(patch: Partial<TailSettings>): void }) {
  return (
    <Subpanel title="Bubbles">
      <PropertyField
        kind="number"
        control="slider"
        label="Size"
        value={settings.bubbleDiameter}
        min={8}
        max={120}
        unit="px"
        onChange={(bubbleDiameter) => edit({ bubbleDiameter })}
      />
      <PropertyField
        kind="number"
        control="slider"
        label="Count"
        value={settings.count}
        min={1}
        max={8}
        onChange={(count) => edit({ count })}
      />
      <PropertyField
        kind="number"
        control="slider"
        label="Gap"
        value={settings.gap}
        min={-1}
        max={1}
        step={0.02}
        display={decimal({ places: 2 })}
        onChange={(gap) => edit({ gap })}
      />
      <PropertyField
        kind="number"
        control="slider"
        label="Base distance"
        value={settings.radial}
        min={-60}
        max={60}
        step={0.5}
        unit="px"
        onChange={(radial) => edit({ radial })}
      />
    </Subpanel>
  );
}
