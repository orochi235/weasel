import { type ReactNode, useState } from 'react';
import type { LensDescribeContext, LensSlotProps, LensSources } from '../sources/lensSource';
import { type SeamPreview, seamOf } from './compare';
import { LensChrome } from './LensChrome';
import { LensNotes } from './LensNotes';
import { LensSlot } from './LensSlot';
import { LensZoom } from './LensZoom';
import { boxStyle } from './lensBoxStyle';
import { createLensCells, LensCellsContext } from './lensCells';
import { HANDLE_SLOP, type LensHitBox } from './lensHitBoxes';
import { shownSettingsOf } from './lensScene';
import { RIM_PX } from './lensShapes';
import type { LensIds, LensScene, LoupePoint } from './lensTypes';

/** What a host's readouts are drawn from: the lens's slot props, and the lens's interior, which holds whatever its
 *  sources attached, such as a host's copy of a story. Null until the interior has mounted. */
export interface LensReadoutProps<C> extends LensSlotProps<C> {
  interior: HTMLElement | null;
}

/** One lens's DOM over its body: what it shows, what it writes over that, its chrome and its zoom. */
export function LensInterior<C>({
  lens,
  rect,
  z,
  reticle,
  slotScale,
  scene,
  sources,
  describe,
  renderReadouts,
  onFocus,
  onRelease,
  preview,
  riding,
}: {
  lens: LensIds;
  rect: LensHitBox['rect'];
  /** Its place in the layer's stacking order (`lensStack`). */
  z: number;
  reticle: LoupePoint;
  /** Client px per px of the layer, on each axis. */
  slotScale: { x: number; y: number };
  scene: LensScene<C>;
  sources: LensSources<C>;
  describe: (compare: C, at: LensDescribeContext) => string;
  renderReadouts: ((props: LensReadoutProps<C>) => ReactNode) | undefined;
  onFocus: ((lensId: string) => void) | undefined;
  /** Hands the keys back to the lens canvas and focus to its input element, as a press on a lens would. */
  onRelease: () => void;
  preview: SeamPreview;
  riding: boolean;
}) {
  const [cells] = useState(createLensCells);
  const [interior, setInterior] = useState<HTMLDivElement | null>(null);
  const settings = shownSettingsOf(scene, lens.lensId);
  if (!settings) return null;
  const props = {
    lens,
    settings: { ...settings, seam: seamOf(settings, preview, lens.lensId) },
    sources,
    reticle,
    size: { width: rect.width, height: rect.height },
    slotScale,
    describe,
  };
  return (
    <div
      ref={setInterior}
      className="lk-lens-interior"
      data-lens={lens.lensId}
      data-shape={settings.shape}
      data-riding={riding ? '' : undefined}
      style={{
        ...boxStyle(rect, z),
        ['--lk-lens-slop' as string]: `${HANDLE_SLOP}px`,
        ['--lk-lens-rim-in' as string]: `${RIM_PX / 2}px`,
      }}
    >
      <LensCellsContext.Provider value={cells}>
        <LensNotes
          readouts={
            renderReadouts && settings.readouts.length > 0 ? (
              <div className="lk-lens-readouts">{renderReadouts({ ...props, interior })}</div>
            ) : null
          }
        >
          <LensSlot {...props} />
        </LensNotes>
        <LensChrome
          {...props}
          {...(onFocus ? { onFocus } : {})}
          hostReadouts={renderReadouts !== undefined}
        />
      </LensCellsContext.Provider>
      <LensZoom
        scene={scene}
        lensId={lens.lensId}
        factor={settings.factor}
        shape={settings.shape}
        size={props.size}
        {...(onFocus ? { onFocus } : {})}
        onRelease={onRelease}
      />
    </div>
  );
}
