import type { ReactElement } from 'react';
import { identityKeyOf } from '@weasel-js/registry';
import { useControlEdits } from '../../useControlEdits';
import { useColorPickBoundary } from '../ColorField/useColorPickBoundary';
import { isGradientPaint, rampBlend, type ColorSpace, type Paint } from '@weasel-js/paint';
import { withPaintKind, type PaintKind, nativeSvgKind, nativeSvgSpace } from '@weasel-js/paint-kinds';
import { useGradientKinds, usePaintKind } from '@weasel-js/paint-kinds/react';
import { paintKindEditor } from '../PaintInput/paintKindEditor';
import { SegmentedBar, type SegmentedBarItem } from '../Segmented';
import { BLEND_SPACES } from './blendSpaces';
import { GradientStops } from './GradientStops';
import { pressedRangeIn } from '../InlineRange/pressedRanges';
import { inertWhen } from '../../inertWhen';
import s from './GradientEditor.module.css';
import { holdScope, useDisabled, useReadOnly, type HoldProps } from '../Disabled';
import { useHoldReason } from '../Disabled/HoldReason';

/**
 * Props for {@link GradientEditor}. `onInput`, `onChange` and `onCancel` are the kit's edit protocol
 * (`docs/conventions.md`, "Edit callbacks"): a stop drag, a color pick, and a switch are each one edit.
 */
export interface GradientEditorProps extends HoldProps {
  /** The gradient being edited: a paint of any gradient kind — one that
   *  `listGradientKinds` returns. */
  value: Paint;
  /** Identity of the paint being edited. Changing it ends the previous owner's interactions and resets uncontrolled selection. */
  owner?: unknown;
  onInput?: (next: Paint) => void;
  /** Return the applied paint, or null if the edit cleared it. */
  onChange: (next: Paint) => Paint | null | void;
  /** A stop drag or an opacity drag was canceled, by Escape or a lost pointer. */
  onCancel?: () => void;
  /** Show the kind switch — every registered gradient kind. Default true;
   *  turn it off when the surrounding UI already owns the kind. */
  kindSwitch?: boolean;
  /** Show the blend-space switch, which writes `interpolate`.
   *  Default true. */
  spaceSwitch?: boolean;
  /**
   * Offer only what an SVG file carries natively: the linear and radial
   * gradients, which SVG has elements for, blended in sRGB, the only space
   * every SVG renderer honors. A conic or mesh gradient exports as a weasel
   * element that other renderers paint as one flat color, and a blend
   * in any other space exports as an attribute they ignore. A value already outside
   * that set keeps its own kind and space on offer, so it can be switched
   * back. Default false.
   */
  svg?: boolean;
  /**
   * Which stop the stop editor is on, as an index into `value.stops`. Omit it
   * and the editor keeps its own selection, starting on the first stop along
   * the gradient. A new `value` keeps that selection while `owner` stays the
   * same. Pass it to share the selection with something else
   * that shows the stops, such as handles on the artwork.
   */
  selectedStop?: number;
  /** The reader picked a stop, or an edit moved the selection: a stop was
   *  added, or the selected one removed. */
  onSelectionChange?: (index: number) => void;
  className?: string;
}

/**
 * Editor for a gradient's kind and colors: the stops of a linear, radial or
 * conic gradient, or the kind's own `Editor`, such as a mesh's corner colors.
 * Switching kind goes through `withPaintKind`, so the colors carry across.
 *
 * Stops are handles on the track, each drawn in its own color. One is
 * selected at a time — by a press, or by focus — and a single row under the
 * track edits it: color, opacity, position, and removal. A press on bare
 * track adds a stop there; arrow keys move a focused handle, and Delete
 * removes it.
 *
 * An added stop takes the color shown there, but can change how the rest is
 * drawn. `hue` belongs to the whole gradient, so under `hue: 'longer'` each
 * half of the split span goes the longer way around between its own two
 * colors. An `ease` leads into one stop, so it starts over at the new stop,
 * and the way into that one has none.
 *
 * Geometry (`from`/`to`, `center`, `radius`, `angle`) is not edited here — on
 * a canvas that belongs on the artwork, via `<GradientHandles>`.
 *
 * Stops are addressed by their position in `value.stops`, which is never
 * reordered, so a drag can cross a neighbor without the two swapping under
 * the pointer.
 */
export function GradientEditor(props: GradientEditorProps): ReactElement {
  const { value, onInput, onChange, onCancel, kindSwitch = true, spaceSwitch = true, svg = false, className } = props;
  // Inert whatever the reason: the reason is read off the group, as its description and tooltip.
  const { disabled, reason } = useDisabled(props);
  const why = useHoldReason(reason);
  const { readOnly } = useReadOnly(props);
  const kind: PaintKind = value.kind ?? 'solid';
  const { space } = rampBlend(value as { interpolate?: ColorSpace });

  const entry = usePaintKind(kind);
  const kinds: readonly SegmentedBarItem<PaintKind>[] = useGradientKinds()
    .filter((entry) => !svg || nativeSvgKind(entry.id) || entry.id === kind)
    .map((entry) => ({ value: entry.id, label: entry.label }));
  const spaces = BLEND_SPACES.filter((item) => !svg || nativeSvgSpace(item.value) || item.value === space);

  const picks = useColorPickBoundary<Paint | null>((next) => next === null ? null : onChange(next));
  const { edits } = useControlEdits(value, { onInput, onChange }, { refuses: disabled || readOnly, owner: props.owner });
  // A switch is an edit of its own, refused while a press holds the track or a color's opacity.
  const pressed = (): boolean => pressedRangeIn(picks.root.current) !== null;
  const afterPick = (change: (current: Paint) => void): void => {
    if (pressed()) return;
    const current = picks.finish(value);
    if (current !== null) change(current);
  };
  const switchKind = (next: PaintKind): void => afterPick((current) => {
    const converted = withPaintKind(current, next);
    if (converted && converted !== current) edits.step(converted);
  });

  return why.wrap(
    <div
      ref={picks.root}
      className={[s.root, className].filter(Boolean).join(' ')}
      role={disabled ? 'group' : undefined}
      aria-disabled={disabled || undefined}
      aria-describedby={why.describedBy}
      data-disabled={disabled ? '' : undefined}
    >
      <div className={s.body} ref={inertWhen(disabled)}>
        {/* The scopes as well as inert: a registered editor's portal sits outside the inert body. */}
        {holdScope(props, <>
          {kindSwitch && (
            <SegmentedBar<PaintKind>
              items={kinds}
              value={kind}
              size="sm"
              aria-label="Gradient kind"
              onChange={(next) => next && switchKind(next)}
            />
          )}

          {renderBody()}
        </>)}
      </div>
    </div>,
  );

  function renderBody(): ReactElement {
    const spaceBar = spaceSwitch && spaces.length > 1 && (
      <SegmentedBar<ColorSpace>
        items={spaces}
        value={space}
        size="sm"
        aria-label="Blend space"
        onChange={(next) => next && afterPick((current) => edits.step({ ...current, interpolate: next } as Paint))}
      />
    );
    const Editor = paintKindEditor(entry);
    if (Editor) {
      return <><Editor key={identityKeyOf(props.owner)} value={value} owner={props.owner} onInput={onInput} onChange={picks.onChange} onCancel={onCancel} />{spaceBar}</>;
    }
    if (isGradientPaint(value)) {
      return (
        <GradientStops
          key={identityKeyOf(props.owner)}
          value={value}
          owner={props.owner}
          spaceBar={spaceBar}
          selectedStop={props.selectedStop}
          onSelectionChange={props.onSelectionChange}
          disabled={disabled}
          readOnly={readOnly}
          onInput={onInput}
          onChange={picks.onChange}
          onCancel={onCancel}
        />
      );
    }
    return <div className={s.noEditor}>{entry?.label ?? kind}: no editor</div>;
  }
}
