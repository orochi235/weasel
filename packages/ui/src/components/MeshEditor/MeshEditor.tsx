import { compositeKey, identityKeyOf } from '@weasel-js/registry';
import { useLayoutEffect, useRef, type ReactElement, type RefObject } from 'react';
import type { EditCallbacks, EditPart } from '@weasel-js/ui-input';
import { useControlEdits } from '../../useControlEdits';
import type { MeshGradientPaint } from '@weasel-js/renderer/mesh';
import { asPaint } from '@weasel-js/paint-kinds';
import { ColorField } from '../ColorField';
import { holdScope, useControlAccess, type HoldProps } from '../Disabled';
import { heldState } from '../Disabled/controlHold';
import { useHeldCallbacks } from '../Disabled/heldCallbacks';
import { pressedRangeIn } from '../InlineRange/pressedRanges';
import { BLEND_SPACES } from '../GradientEditor/blendSpaces';
import { SegmentedBar } from '../Segmented';
import { paintPreviewCss, rampBlend, type ColorSpace, type Paint } from '@weasel-js/paint';
import s from './MeshEditor.module.css';

const SPACE: EditPart<MeshGradientPaint, ColorSpace> = {
  read: (mesh) => mesh.interpolate ?? 'rgb',
  write: (mesh, interpolate) => ({ ...mesh, interpolate }),
};

/** One corner's color, as an edit's part: gone if the patch list shrinks. */
function cornerPart(mesh: MeshGradientPaint, patchIndex: number, corner: number): EditPart<MeshGradientPaint, string> {
  const count = mesh.patches.length;
  return {
    read: (now) => (now.patches.length >= count ? now.patches[patchIndex]?.colors[corner] : undefined),
    write: (now, color) => ({
      ...now,
      patches: now.patches.map((patch, i) => {
        if (i !== patchIndex) return patch;
        const [a, b, c, d] = patch.colors;
        const colors: [string, string, string, string] = [a, b, c, d];
        colors[corner] = color;
        return { ...patch, colors };
      }),
    }),
  };
}

/**
 * One corner's field. React runs a removed field's cleanup before any effect of the render that removed it, so a cancel
 * the field sent from there would write its patch back: a corner that goes sends nothing, and leaves `part` in `left`
 * for the editor to end.
 */
function CornerField({ part, left, edit, color, label }: {
  part: string;
  left: RefObject<string[]>;
  edit: Required<EditCallbacks<string>>;
  color: string;
  label: string;
}): ReactElement {
  const gone = useRef(false);
  useLayoutEffect(() => {
    gone.current = false;
    const parts = left.current;
    return () => {
      gone.current = true;
      parts.push(part);
    };
  }, [part, left]);
  return (
    <ColorField
      value={color}
      alpha
      aria-label={label}
      className={s.corner}
      onInput={(next) => { if (!gone.current) edit.onInput(next); }}
      onChange={edit.onChange}
      onCancel={() => { if (!gone.current) edit.onCancel(); }}
    />
  );
}

/** Props for {@link MeshEditor}. `onInput` fires throughout a gesture and
 *  `onChange` once at its end. Disabled or read-only, every corner field and the space switch are held. */
export interface MeshEditorProps extends HoldProps {
  value: MeshGradientPaint;
  /** Identity of the mesh being edited. Changing it ends the previous owner's corner edit. */
  owner?: unknown;
  /** Emitted as a `Paint`, which is what every paint control passes
   *  around — `Paint`'s discriminant stays closed over the built-in
   *  members, so a registered kind's own shape only travels through it. */
  onInput?: (next: Paint) => void;
  onChange: (next: Paint) => void;
  /** A corner's edit ended with nothing to keep, after `onInput` got its starting paint back. */
  onCancel?: () => void;
  /** Show the blend-space switch. Default true. */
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
  const access = useControlAccess(props);
  const { onInput, onChange, onCancel } = useHeldCallbacks(access)(props);
  // A commit-only caller sees the corner's draft in its patch's swatch too.
  const mesh = props.value.patches ? props.value : { ...props.value, patches: [] };
  const { shown: value, edits } = useControlEdits<MeshGradientPaint>(mesh, {
    onInput: onInput && ((next) => onInput(asPaint(next))),
    onChange: (next) => onChange(asPaint(next)),
    onCancel,
  }, { refuses: access.state !== 'enabled', owner: props.owner });
  const { space } = rampBlend(value);
  const root = useRef<HTMLDivElement>(null);
  const left = useRef<string[]>([]);
  // After the edits have seen this render's value, which ends one whose corner is gone.
  useLayoutEffect(() => {
    for (const part of left.current.splice(0)) edits.nested(part, () => null).onCancel();
  });

  return (
    <div ref={root} className={[s.root, className].filter(Boolean).join(' ')} data-held={heldState(access)}>
      {holdScope(
        props,
        <>
          {value.patches.map((patch, patchIndex) => (
            // A patch has no id; its position in the list is its identity, the way
            // a gradient stop's is.
            <div key={compositeKey([identityKeyOf(props.owner), patchIndex])} className={s.patch}>
              <span
                className={s.preview}
                aria-hidden="true"
                style={{ background: previewOf(value, patchIndex) }}
              />
              <div className={s.corners}>
                {patch.colors.map((color, corner) => {
                  const part = `${patchIndex}.${corner}`;
                  const edit = edits.nested(part, () => edits.begin(cornerPart(value, patchIndex, corner)));
                  return <CornerField
                    key={corner} part={part} left={left} edit={edit} color={color}
                    label={`Patch ${patchIndex + 1} corner ${corner + 1}`}
                  />;
                })}
              </div>
            </div>
          ))}

          {spaceSwitch && (
            <SegmentedBar<ColorSpace>
              items={BLEND_SPACES}
              value={space}
              size="sm"
              aria-label="Blend space"
              onChange={(next) => next && !pressedRangeIn(root.current) && edits.step(next, SPACE)}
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
