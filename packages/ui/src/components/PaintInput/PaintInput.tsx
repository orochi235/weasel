import { useCallback, useState, type ReactElement } from 'react';
import { paintKindOf, withPaintKind, type PaintKind, type PaintKindEntry } from '@weasel-js/paint-kinds';
import { usePaintKind, usePaintKinds } from '@weasel-js/paint-kinds/react';
import { Icon } from '../Icon/Icon';
import type { IconSpec } from '@weasel-js/icons';
import { icon } from '../../icons.gen';
import { useColorPickBoundary } from '../ColorField/useColorPickBoundary';
import { pressedRangeIn } from '../InlineRange/pressedRanges';
import { ColorField } from '../ColorField';
import { OpacityRange } from '../OpacityRange/OpacityRange';
import { GradientEditor } from '../GradientEditor';
import { paintKindEditor } from './paintKindEditor';
import { PatternPicker } from '../PatternPicker';
import { solidColorOf, hexAlpha, paintAlpha, paintWithAlpha, solid, rgbaToHex, tryParseColor, withAlpha01, isPatternPaint, INHERIT, type Inherit, type Paint } from '@weasel-js/paint';
import { SegmentedBar, type SegmentedBarItem } from '../Segmented';
import { paintSwatchStyle } from './paintSwatch';
import s from './PaintInput.module.css';

/** What a kind with no color of its own seeds from. */
const FALLBACK_COLOR = '#000000ff';

/** The bar's answer for "no paint at all". Not a registered kind, so it is
 *  this control's own segment. */
const NONE = 'none';

/** A solid's RGB and effective alpha, including any alpha in its CSS color. */
function solidField(paint: Paint): { color: string; alpha: number } {
  const color = (paint as { color: string }).color;
  const rgba = tryParseColor(color);
  const alpha = (rgba?.[3] ?? 1) * paintAlpha(paint);
  return { color: rgba ? withAlpha01(rgbaToHex([rgba[0], rgba[1], rgba[2]]), alpha) : color, alpha };
}

/** `solid(color)` at the slider's own 1% resolution: the alpha arrives
 *  through a hex channel, which would turn 70% into 0.70196. An alpha byte
 *  `prior` already shows was not moved, so `prior`'s exact alpha is kept. */
function solidFromField(color: string, prior?: Paint): Paint {
  const paint = solid(color);
  const before = prior === undefined ? undefined : solidField(prior);
  const alpha = paint.opacity ?? 1;
  const opacity = before && alpha === hexAlpha(before.color) ? before.alpha : Math.round(alpha * 100) / 100;
  return opacity === 1 ? { color: paint.color } : { ...paint, opacity };
}

/** A paint's own discriminant. The solid member leaves `kind` off, and an
 *  explicit `null` is the absence of paint rather than an unknown one. */
function kindOf(paint: Paint | Inherit | null | undefined): PaintKind | null {
  if (paint === null) return NONE;
  if (paint === undefined) return null;
  if (paint === INHERIT) return INHERIT;
  return paint.kind ?? 'solid';
}

/** `value` when it is a paint of its own. */
export const ownPaint = (value: Paint | Inherit | null | undefined): Paint | null | undefined =>
  (value === INHERIT ? undefined : value);

function segment(id: string, label: string, ref: IconSpec | undefined): SegmentedBarItem<PaintKind> {
  return ref
    // Icon-only: the full label stays the accessible name. 14, not 15: a
    // `sm` bar is 17px tall over 1px of padding, so 15 fills the segment box.
    ? { value: id, label: <Icon name={ref} size={14} />, ariaLabel: label }
    : { value: id, label };
}

/** The entry that seeds each segment of the kind bar: one segment per family,
 *  seeded by its first member; a kind without a family is its own segment. */
function firstOfSegment(entries: readonly PaintKindEntry[]): Map<string, PaintKindEntry> {
  const firstOf = new Map<string, PaintKindEntry>();
  for (const entry of entries) {
    const id = entry.family?.id ?? entry.id;
    if (!firstOf.has(id)) firstOf.set(id, entry);
  }
  return firstOf;
}

function segmentItems(
  firstOf: ReadonlyMap<string, PaintKindEntry>, allowNone: boolean, allowInherit: boolean,
): readonly SegmentedBarItem<PaintKind>[] {
  return [
    ...(allowNone ? [segment(NONE, 'None', icon('paint-kinds:none'))] : []),
    ...(allowInherit ? [segment(INHERIT, 'Inherit', icon('paint-kinds:inherit'))] : []),
    ...[...firstOf].map(([id, entry]) => segment(
      id, entry.family?.label ?? entry.label, entry.family ? entry.family.icon : entry.icon,
    )),
  ];
}

/** An "Inherit" choice for a paint control: what it paints, and what picking it does. */
export interface PaintInherit {
  /** `null` for none, `undefined` where that is not one paint. */
  paint: Paint | null | undefined;
  onInherit: () => void;
}

/** Props for {@link PaintInput}. `onInput` fires throughout a gesture and
 *  `onChange` once at its end. */
export interface PaintInputProps {
  /** The paint being edited. `null` is an explicit "no paint"; `undefined`
   *  is no value to show; `'inherit'` takes the enclosing container's. */
  value: Paint | Inherit | null | undefined;
  /** Present, "Inherit" is offered beside "None". */
  inherit?: PaintInherit;
  /** Indeterminate presentation: no kind lit, and the body withheld because
   *  there is no single paint to show. */
  mixed?: boolean;
  /** Dim the control — a value is in effect but was never chosen. */
  unset?: boolean;
  /** Restrict the kind bar. Default: every registered kind. */
  kinds?: readonly PaintKind[];
  /** Offer "None". Default `true`. Turn it off where the slot cannot express
   *  absence. */
  allowNone?: boolean;
  /** Offer an opacity control, for a solid beside its color and for any other kind under its editor. Default `true`.
   *  Off, a paint keeps the opacity it has when its color or its kind's settings change. */
  alpha?: boolean;
  /** What the control is pointed at: a selection key, a node id. Switching
   *  kinds brings back the paint last seen for that kind, and that memory is
   *  dropped when this changes, so one subject is never offered another's
   *  paints. Leave it off for a control that only ever edits one thing. */
  subject?: string | number;
  onInput?: (next: Paint | null) => void;
  /** Once per gesture. Return the paint actually applied when it differs, and a
   *  solid's recent color records that paint's color instead. */
  onChange: (next: Paint | null) => Paint | null | void;
  /** An edit was abandoned, by Escape or a lost pointer, after `onInput` got its starting paint back. */
  onCancel?: () => void;
  /** Names the paint this control edits — `Fill`, `Color`. Carried by the
   *  solid body's swatch, which is the part with a value to announce. */
  'aria-label'?: string;
  className?: string;
}

/**
 * Editor for a whole `Paint` — a kind bar over whichever body that kind
 * wants. The bar is driven by the paint-kind registry, so a consumer's
 * registered kind appears in it and renders that entry's `Editor`. Kinds
 * sharing a `family` are one segment, and that segment's body picks the member.
 *
 * Geometry is deliberately absent — on a canvas it belongs on the artwork,
 * via `<SceneGradientHandles>`.
 */
export function PaintInput(props: PaintInputProps): ReactElement {
  const {
    value: given, mixed = false, unset = false, kinds, allowNone = true, alpha = true,
    subject, onInput, onChange, onCancel, className,
  } = props;
  const inheriting = given === INHERIT;
  const value = ownPaint(given);
  const { inherit } = props;
  const ariaLabel = props['aria-label'];

  // Per-segment memory, so linear → solid → linear comes back with its stops.
  const [held, setHeld] = useState(() => ({ subject, kinds: new Map<PaintKind, Paint>() }));
  let memory = held;
  if (!Object.is(held.subject, subject)) {
    memory = { subject, kinds: new Map() };
    setHeld(memory);
  }
  const remembered = memory.kinds;

  const valueKind = usePaintKind(value?.kind);
  const entries = usePaintKinds().filter(
    (entry) => kinds === undefined || kinds.includes(entry.id),
  );
  const ownKind = kindOf(given);
  const memoryKey = mixed || ownKind === null ? null : valueKind?.family?.id ?? ownKind;
  if (value != null && memoryKey !== null) remembered.set(memoryKey, value);
  const offered = ownKind === NONE || ownKind === INHERIT || entries.some((entry) => entry.id === ownKind);
  const active = offered ? memoryKey : null;
  const firstOf = firstOfSegment(entries);
  const items = segmentItems(firstOf, allowNone, inherit !== undefined);

  /** The color a switch seeds from: whatever the current paint shows. */
  const shown = inheriting ? inherit?.paint : value;
  const shownKind = usePaintKind(shown?.kind);
  const currentColor = useCallback((): string => {
    if (shown == null) return FALLBACK_COLOR;
    return shownKind?.colorOf(shown) ?? FALLBACK_COLOR;
  }, [shown, shownKind]);

  const picks = useColorPickBoundary(onChange);
  const switchKind = (kind: PaintKind): void => {
    if (kind === active || pressedRangeIn(picks.root.current)) return;
    const current = picks.finish(value);
    if (kind === NONE) {
      onChange(null);
      return;
    }
    if (kind === INHERIT) {
      inherit?.onInherit();
      return;
    }
    const seen = remembered.get(kind);
    // The memory is by segment, and a family's segment may have held a member `kinds` now leaves out.
    if (seen !== undefined && entries.some((entry) => entry.id === kindOf(seen))) {
      onChange(seen);
      return;
    }
    // A family's segment is named by the family, so the paint converts to the member that seeds it.
    const entry = firstOf.get(kind);
    const converted = current != null ? withPaintKind(current, entry?.id ?? kind) : undefined;
    if (converted !== undefined) {
      onChange(converted);
      return;
    }
    // Seeded from the paint the finished pick left, which the owner may have applied differently from the pick.
    const color = inheriting || current == null ? currentColor() : paintKindOf(current)?.colorOf(current) ?? currentColor();
    if (entry) onChange(entry.seed(color));
  };

  return (
    <div
      ref={picks.root}
      className={[s.root, unset && s.unset, className].filter(Boolean).join(' ')}
      title={unset ? 'Not set' : undefined}
    >
      <SegmentedBar<PaintKind>
        items={items}
        value={active}
        size="sm"
        aria-label="Paint kind"
        onChange={(kind) => kind && switchKind(kind)}
      />
      {!mixed && inheriting ? <InheritedSwatch paint={inherit?.paint} /> : (
        <PaintBody
          value={value}
          mixed={mixed}
          valueKind={valueKind}
          solidAllowed={kinds === undefined || kinds.includes('solid')}
          kinds={kinds}
          alpha={alpha}
          currentColor={currentColor}
          subject={subject}
          onInput={onInput}
          onChange={picks.onChange}
          onCancel={onCancel}
          ariaLabel={ariaLabel}
        />
      )}
    </div>
  );
}

/** Props for {@link PaintBody}: what {@link PaintInput} shows under its kind bar. */
interface PaintBodyProps {
  value: Paint | null | undefined;
  mixed: boolean;
  valueKind: ReturnType<typeof usePaintKind>;
  /** Whether `kinds` offers solid, which a mixed or missing value's color field would write. */
  solidAllowed: boolean;
  /** {@link PaintInputProps.kinds}, which the pattern segment's picker offers too. */
  kinds: readonly PaintKind[] | undefined;
  /** {@link PaintInputProps.alpha}. */
  alpha: boolean;
  /** The color a pattern seeds from. */
  currentColor: () => string;
  /** {@link PaintInputProps.subject}: a read still in flight when it changes belongs to the subject it started on. */
  subject: string | number | undefined;
  onInput?: (next: Paint | null) => void;
  onChange: (next: Paint | null) => Paint | null | void;
  onCancel?: () => void;
  ariaLabel?: string;
}

/** The color a solid commit records: the applied paint's, its opacity folded in, when the consumer named one. */
function appliedColor(applied: Paint | null | void): string | undefined {
  return applied && solidColorOf(applied) !== undefined ? solidField(applied).color : undefined;
}

/** The editor for whichever kind the bar has lit. */
function PaintBody(props: PaintBodyProps): ReactElement | null {
  const { value, mixed, valueKind, solidAllowed, kinds, alpha, currentColor, subject, onInput, onChange, onCancel, ariaLabel } = props;
  return renderBody();

  /** A solid's alpha rides its swatch; every other kind has no one color to
   *  carry it, so its `opacity` gets the same slider under the body. */
  function withOpacity(paint: Paint, body: ReactElement): ReactElement {
    if (!alpha) return body;
    return (
      <>
        {body}
        <div className={s.opacity}>
          <OpacityRange
            value={paintAlpha(paint)}
            aria-label={ariaLabel}
            onInput={onInput && ((a01) => onInput(paintWithAlpha(paint, a01)))}
            onChange={(a01) => onChange(paintWithAlpha(paint, a01))}
            onCancel={onCancel}
          />
        </div>
      </>
    );
  }

  function renderBody(): ReactElement | null {
    if (mixed || value === undefined) {
      if (!solidAllowed) return null;
      return (
        <ColorField
          mixed
          aria-label={ariaLabel}
          onInput={(color) => onInput?.(solidFromField(color))}
          onChange={(color) => appliedColor(onChange(solidFromField(color)))}
          onCancel={onCancel}
        />
      );
    }
    // Absence has nothing to edit. The lit segment is the whole statement.
    if (value === null) return null;
    // Every gradient kind is `GradientEditor`'s, which mounts the kind's own
    // `Editor` when it has one.
    if (valueKind?.stopsOf) {
      return withOpacity(value, (
        <GradientEditor
          value={value}
          kindSwitch={false}
          owner={subject}
          onInput={onInput}
          onChange={onChange}
          onCancel={onCancel}
        />
      ));
    }
    const Editor = paintKindEditor(valueKind);
    if (Editor) {
      return withOpacity(value, <Editor value={value} owner={subject} onInput={onInput} onChange={onChange} onCancel={onCancel} />);
    }
    if (isPatternPaint(value)) {
      return withOpacity(
        value,
        <PatternPicker owner={subject} value={value} color={currentColor()} kinds={kinds} onChange={onChange} />,
      );
    }
    const kind = kindOf(value);
    if (kind !== 'solid') {
      // Editing a paint this control cannot represent would overwrite it, so
      // a kind with no editor is shown and left alone.
      return <div className={s.noEditor}>{valueKind?.label ?? kind}: no editor</div>;
    }
    return (
      <ColorField
        value={solidField(value).color}
        alpha={alpha}
        aria-label={ariaLabel}
        onInput={(color) => onInput?.(solidFromField(color, value))}
        onChange={(color) => appliedColor(onChange(solidFromField(color, value)))}
        onCancel={onCancel}
      />
    );
  }
}

/** What an inheriting paint shows: the container's paint, which is edited there. */
function InheritedSwatch({ paint }: { paint: Paint | null | undefined }): ReactElement {
  const preview = paintSwatchStyle(paint);
  const name = paint === undefined ? 'Inherits mixed paints'
    : paint === null ? 'Inherits no paint'
      : `Inherits ${solidColorOf(paint) ?? paint.kind}`;
  return (
    <span
      className={s.inherited}
      role="img"
      aria-label={name}
      title={name}
      {...(preview ? { style: preview } : { 'data-empty': '' })}
    />
  );
}
