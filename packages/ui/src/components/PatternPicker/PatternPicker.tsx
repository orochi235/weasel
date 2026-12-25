import { useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type CSSProperties, type ReactElement } from 'react';
import {
  composePatternTransform,
  decomposePatternTransform,
  isImagePatternPaint,
  isTilePaint,
  TILE_KINDS,
  type ImagePatternPaint,
  type PatternPaint,
  type TileKind,
  type TilePaint,
  type TilePatternSpec,
} from '@weasel-js/paint';
import { seedTile, tilePreviewCssUrl, type PaintKind } from '@weasel-js/paint-kinds';
import { DEG_TO_RAD, RAD_TO_DEG, wrapAngle } from '@weasel-js/geom';
import { useLatestOnly } from '@weasel-js/react';
import { cssString } from '@weasel-js/registry';
import { unit } from '@weasel-js/quantity';
import { Icon } from '../Icon';
import { icon } from '../../icons.gen';
import { UnitField } from '../NumberField';
import { SegmentedBar } from '../Segmented';
import { holdScope, type HoldProps } from '../Disabled';
import { useControlHold } from '../Disabled/controlHold';
import f from '../Field/Field.module.css';
import { readImageFile, readImageSize, type ReadImage } from './readImageFile';
import s from './PatternPicker.module.css';

/** Tile sizes the picker offers, coarse enough that each reads as a
 *  distinct texture rather than a nudge. */
const TILE_SIZES: readonly { value: number; label: string }[] = [
  { value: 4, label: 'S' },
  { value: 8, label: 'M' },
  { value: 16, label: 'L' },
  { value: 32, label: 'XL' },
];

const DEFAULT_TILE_SIZE = 8;

/** An image tile's longest side at each size step. A picture needs more room
 *  than a line texture to read as itself. */
const IMAGE_TILE_SIZES: readonly { value: number; label: string }[] = [
  { value: 32, label: 'S' },
  { value: 64, label: 'M' },
  { value: 128, label: 'L' },
  { value: 256, label: 'XL' },
];

const DEFAULT_IMAGE_TILE_SIZE = 128;

/** Every swatch previews at one size so the grid compares tiles, not scales. */
const PREVIEW_SIZE = 16;

const DEGREES = unit('°', { places: 1 });

/** Rotation in degrees, folded into (-180, 180]. */
function toDegrees(rad: number): number {
  return wrapAngle(rad) * RAD_TO_DEG;
}

/** `value` with its transform's rotation replaced, the transform dropped when
 *  nothing is left of it. */
function withRotation(value: PatternPaint, degrees: number): PatternPaint {
  const parts = decomposePatternTransform(value.transform);
  const [a, b, c, d] = composePatternTransform({ ...parts, rotation: degrees * DEG_TO_RAD });
  const { transform: _drop, ...rest } = value;
  const identity = Math.abs(a - 1) < 1e-9 && Math.abs(b) < 1e-9 && Math.abs(c) < 1e-9 && Math.abs(d - 1) < 1e-9;
  return identity ? rest : { ...rest, transform: [a, b, c, d] };
}

/** A tile paint seeded from a color, at one of the picker's sizes. */
export function seedPattern(
  tile: TileKind,
  from: string,
  size: number = DEFAULT_TILE_SIZE,
): TilePaint {
  return { ...seedTile(tile, from), size };
}

/**
 * An image paint of `image`, its tile scaled so the longest side is `longest`
 * units with the picture's own proportions. `units: 'bounds'` anchors it to
 * the node's box, as a seeded tile is.
 */
export function seedImagePattern(
  image: ReadImage,
  longest: number = DEFAULT_IMAGE_TILE_SIZE,
): ImagePatternPaint {
  return { kind: 'image', src: image.src, units: 'bounds', ...imageExtent(image, longest) };
}

function imageExtent(size: { width: number; height: number }, longest: number): { width: number; height: number } {
  const extent = Math.max(size.width, size.height, Number.MIN_VALUE);
  return { width: (size.width / extent) * longest, height: (size.height / extent) * longest };
}

/** Props for {@link PatternPicker}. Disabled or read-only, no tile, upload, size, or rotation commits. */
export interface PatternPickerProps extends HoldProps {
  /** The pattern paint being edited. */
  value: PatternPaint;
  /** The color new tiles are seeded with — the paint's own, normally. */
  color: string;
  /** Committed value: one call per click. A tile pick, an image upload, a
   *  size change and a committed rotation are each a complete gesture, so
   *  there is no `onInput`. */
  onChange: (next: PatternPaint) => void;
  className?: string;
  /** Turn a picked file into the stored image. Defaults to embedding it as a
   *  `data:` URI, downscaled; a consumer storing images elsewhere returns a
   *  URL of its own here. */
  readImage?: (file: File) => Promise<ReadImage>;
  /** The kinds a pick may write, as `PaintInput`'s `kinds`: a tile kind left out has no swatch, and leaving out
   *  `image` drops the upload swatch. Default: every tile kind and `image`. */
  kinds?: readonly PaintKind[];
  /** The editing subject. Changing it cancels a pending image import. */
  owner?: unknown;
}

/** A new pattern in place of `of`, keeping the placement the picker's own controls don't set: its units, origin,
 *  transform, and opacity, each as `of` has it, absent included. */
function carried(next: PatternPaint, of: PatternPaint): PatternPaint {
  const { units: _units, origin: _origin, transform: _transform, opacity: _opacity, ...tile } = next;
  return {
    ...tile,
    ...(of.units !== undefined && { units: of.units }),
    ...(of.origin !== undefined && { origin: of.origin }),
    ...(of.transform !== undefined && { transform: of.transform }),
    ...(of.opacity !== undefined && { opacity: of.opacity }),
  } as PatternPaint;
}

function sizedPreview(tile: TilePatternSpec, size: number): TilePatternSpec {
  const scale = PREVIEW_SIZE / size;
  switch (tile.kind) {
    case 'hatch':
    case 'crosshatch':
      return { ...tile, size: PREVIEW_SIZE, ...(tile.lineWidth !== undefined && { lineWidth: tile.lineWidth * scale }) };
    case 'dots':
      return { ...tile, size: PREVIEW_SIZE, ...(tile.radius !== undefined && { radius: tile.radius * scale }) };
    case 'chunks':
      return { ...tile, size: PREVIEW_SIZE, ...(tile.chunkSize !== undefined && { chunkSize: tile.chunkSize * scale }) };
  }
}

/**
 * Grid of tile swatches over a size switch and a rotation field, each swatch
 * previewing the real tile at the current color. The last swatch uploads an
 * image to tile, and previews the one in use. Rotation edits only the
 * rotation part of the paint's `transform`; scale and skew survive it.
 *
 * The preview shares its shape mapper with what the renderer paints, so a
 * swatch cannot drift from the texture it selects.
 */
export function PatternPicker(props: PatternPickerProps): ReactElement {
  const { value, color, className, readImage = readImageFile, kinds } = props;
  const offers = (kind: PaintKind): boolean => kinds === undefined || kinds.includes(kind);
  const hold = useControlHold(props);
  const onChange = hold.callbacks({ onChange: props.onChange }).onChange;
  // A `texture` paint names no tile, so the picker shows none selected and
  // replaces it wholesale on the next click.
  const tile = isTilePaint(value) ? value : null;
  const image = isImagePatternPaint(value) ? value : null;
  const size = tile?.size ?? DEFAULT_TILE_SIZE;
  const extent = useImageExtent(image);
  const fileInput = useRef<HTMLInputElement>(null);
  const reading = useLatestOnly();
  const canUpload = offers('image') && !hold.refuses;
  const { owner } = props;
  useLayoutEffect(() => { reading.drop(); }, [reading, owner, canUpload]);
  // A read finishes renders later: it commits the value and calls the onChange it finds then.
  const latest = useRef({ value, onChange });
  useLayoutEffect(() => { latest.current = { value, onChange }; });

  const pick = (kind: TileKind): void => {
    reading.drop();
    // The tile in use is kept as it is: a fresh seed would drop its own design.
    if (tile?.kind === kind) return;
    onChange(carried(seedPattern(kind, color, size), value));
  };

  const upload = (e: ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    // Cleared so picking the same file again still fires a change.
    e.target.value = '';
    if (!file || !canUpload) return;
    const mine = reading.take();
    readImage(file).then(
      (read) => {
        const now = latest.current;
        if (mine()) now.onChange(carried(seedImagePattern(read), now.value));
      },
      (err: unknown) => {
        if (mine()) console.warn(`weasel PatternPicker: "${file.name}" could not be read as an image`, err);
      },
    );
  };

  const resize = (nextSize: number): void => {
    if (tile) onChange({ ...tile, size: nextSize });
    else if (image && extent) onChange({ ...image, ...imageExtent(extent, nextSize) });
  };

  return (
    <div className={[s.root, className].filter(Boolean).join(' ')} data-held={hold.held}>
      {hold.wrap(
        <div className={s.grid}>
          {TILE_KINDS.filter(offers).map((kind) => {
            const selected = tile?.kind === kind;
            const preview = selected ? sizedPreview(tile, size) : { ...seedTile(kind, color), size: PREVIEW_SIZE };
            return (
              <button
                key={kind}
                type="button"
                className={[s.swatch, selected && s.swatchActive].filter(Boolean).join(' ')}
                style={{ ['--tile-preview' as string]: tilePreviewCssUrl(preview) } as CSSProperties}
                title={kind}
                aria-label={kind}
                aria-pressed={selected}
                tabIndex={hold.tabIndex(0)}
                {...hold.focus}
                onClick={() => pick(kind)}
              />
            );
          })}
          {offers('image') && (
            <>
              <button
                type="button"
                className={[s.swatch, s.imageSwatch, image && s.swatchActive].filter(Boolean).join(' ')}
                style={image ? { ['--tile-preview' as string]: `url(${cssString(image.src)})` } as CSSProperties : undefined}
                title="Upload an image to tile"
                aria-label="image"
                aria-pressed={image !== null}
                tabIndex={hold.tabIndex(0)}
                {...hold.focus}
                onClick={hold.gate(() => fileInput.current?.click())}
              >
                {image ? null : <Icon name={icon('add')} size={14} />}
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                className={s.fileInput}
                tabIndex={-1}
                aria-hidden
                data-testid="pattern-image-file"
                onChange={upload}
              />
            </>
          )}
        </div>,
      )}
      {holdScope(
        props,
        <>
          <SegmentedBar<number>
            items={image ? IMAGE_TILE_SIZES : TILE_SIZES}
            value={extent ? Math.max(extent.width, extent.height) : tile ? size : null}
            disabled={!tile && !extent}
            size="sm"
            aria-label="Tile size"
            onChange={(v) => v != null && resize(v)}
          />
          <RotationField value={value} onChange={onChange} />
        </>,
      )}
    </div>
  );
}

/** The rotation part of `value`'s transform, in degrees; scale and skew survive an edit. */
function RotationField({ value, onChange }: { value: PatternPaint; onChange: (next: PatternPaint) => void }): ReactElement {
  const id = useId();
  return (
    <div className={`${f.field} ${f.control} ${f.fit} ${f.row}`}>
      <label className={f.label} htmlFor={id}>Rotation</label>
      <UnitField
        id={id}
        width="fit"
        steppers
        value={toDegrees(decomposePatternTransform(value.transform).rotation)}
        step={15}
        display={DEGREES}
        onChange={(deg) => onChange(withRotation(value, deg))}
      />
    </div>
  );
}

type Extent = { width: number; height: number };

/**
 * An image paint's tile extent, as the renderer draws it: each side the paint sets, and each it leaves out at the
 * picture's natural size, which takes a decode. Null until that decode lands, or for no image paint.
 */
function useImageExtent(paint: ImagePatternPaint | null): Extent | null {
  const src = paint?.src;
  const complete = paint?.width !== undefined && paint.height !== undefined;
  const [natural, setNatural] = useState<{ src: string; size: Extent | null } | null>(null);
  useEffect(() => {
    if (src === undefined || complete) return;
    let live = true;
    void readImageSize(src).then((size) => { if (live) setNatural({ src, size }); });
    return () => { live = false; };
  }, [src, complete]);
  if (!paint) return null;
  const size = natural?.src === paint.src ? natural.size : null;
  const width = paint.width ?? size?.width;
  const height = paint.height ?? size?.height;
  return width !== undefined && height !== undefined ? { width, height } : null;
}
