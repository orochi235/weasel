import { useRef, type ReactElement } from 'react';
import { useEditDraft } from '../../useEditDraft';
import type { MeshGradientPaint } from '@weasel-js/renderer/mesh';
import { asPaint } from '@weasel-js/paint-kinds';
import { ColorField } from '../ColorField';
import { holdScope, useControlAccess, type HoldProps } from '../Disabled';
import { heldState } from '../Disabled/controlHold';
import { SegmentedBar, type SegmentedBarItem } from '../Segmented';
import { paintPreviewCss, type ColorSpace, type Paint } from '@weasel-js/paint';
import s from './MeshEditor.module.css';

const SPACES: readonly SegmentedBarItem<ColorSpace>[] = [
  { value: 'rgb', label: 'sRGB' },
  { value: 'oklab', label: 'OKLab' },
  { value: 'oklch', label: 'OKLCh' },
];

/** Props for {@link MeshEditor}. `onInput` fires throughout a gesture and
 *  `onChange` once at its end. Disabled or read-only, every corner field and the space switch are held. */
export interface MeshEditorProps extends HoldProps {
  value: MeshGradientPaint;
  /** Emitted as a `Paint`, which is what every paint control passes
   *  around — `Paint`'s discriminant stays closed over the built-in
   *  members, so a registered kind's own shape only travels through it. */
  onInput?: (next: Paint) => void;
  onChange: (next: Paint) => void;
  /** A corner's opacity drag was abandoned, after `onInput` got its starting paint back. */
  onCancel?: () => void;
  /** Show the sRGB / OKLab / OKLCh switch. Default true. */
  spaceSwitch?: boolean;
  className?: string;
}

/**
 * Editor for a mesh gradient's colors.
 *
 * Geometry is absent for the same reason it is absent from `GradientEditor`:
 * a patch's twelve control points are a thing to drag on the artwork
 * (`MeshHandles`), not a column of numbers in a panel. What is left is what a panel is good at — the
 * color at each corner, and the space the four of them blend through.
 *
 * Corners are numbered in the patch's own walk order, which is the order the
 * paint stores them in, so a corner's number is stable while it is dragged.
 */
export function MeshEditor(props: MeshEditorProps): ReactElement {
  const { spaceSwitch = true, className } = props;
  // A commit-only caller sees the corner's draft in its patch's swatch too.
  const draft = useEditDraft<MeshGradientPaint>(props.value, {
    onInput: props.onInput && ((next) => props.onInput!(asPaint(next))),
    onChange: (next) => props.onChange(asPaint(next)),
    onCancel: props.onCancel,
  });
  const value = draft.shown;
  // The paint the corner edit under way began from. A field gives its starting color back on a cancel in its own
  // spelling (`#ff0000ff` for `#f00`), so the cancel sends this, the paint as it was, last.
  const from = useRef<MeshGradientPaint | null>(null);
  const onInput = (next: MeshGradientPaint): void => {
    from.current ??= props.value;
    draft.onInput(next);
  };
  const onChange = (next: MeshGradientPaint): void => {
    from.current = null;
    draft.onChange(next);
  };
  const onCancel = (): void => {
    const start = from.current;
    from.current = null;
    if (start) draft.onInput(start);
    draft.onCancel();
  };
  const space = value.interpolate ?? 'rgb';
  const access = useControlAccess(props);

  const withCorner = (patchIndex: number, corner: number, color: string): MeshGradientPaint => ({
    ...value,
    patches: value.patches.map((patch, i) => {
      if (i !== patchIndex) return patch;
      const [a, b, c, d] = patch.colors;
      const next: [string, string, string, string] = [a, b, c, d];
      next[corner] = color;
      return { ...patch, colors: next };
    }),
  });

  return (
    <div className={[s.root, className].filter(Boolean).join(' ')} data-held={heldState(access)}>
      {holdScope(
        props,
        <>
          {value.patches.map((patch, patchIndex) => (
            // A patch has no id; its position in the list is its identity, the way
            // a gradient stop's is.
            <div key={patchIndex} className={s.patch}>
              <span
                className={s.preview}
                aria-hidden="true"
                style={{ background: previewOf(value, patchIndex) }}
              />
              <div className={s.corners}>
                {patch.colors.map((color, corner) => (
                  <ColorField
                    key={corner}
                    value={color}
                    alpha
                    aria-label={`Patch ${patchIndex + 1} corner ${corner + 1}`}
                    className={s.corner}
                    onInput={(next) => onInput(withCorner(patchIndex, corner, next))}
                    onChange={(next) => onChange(withCorner(patchIndex, corner, next))}
                    onCancel={onCancel}
                  />
                ))}
              </div>
            </div>
          ))}

          {spaceSwitch && (
            <SegmentedBar<ColorSpace>
              items={SPACES}
              value={space}
              size="sm"
              aria-label="Blend space"
              onChange={(next) => next && onChange({ ...value, interpolate: next })}
            />
          )}
        </>,
      )}
    </div>
  );
}

/** One patch as a swatch: the paint with the other patches taken out, so a
 *  multi-patch mesh shows which row belongs to which part of it. */
function previewOf(value: MeshGradientPaint, patchIndex: number): string | undefined {
  return paintPreviewCss(
    { ...value, patches: [value.patches[patchIndex]] } as unknown as Paint,
  );
}
