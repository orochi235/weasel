import { type LoupeMode, type LoupePoint, type LoupeSize, loupeExtent } from '@weasel-js/loupe';
import type { CSSProperties } from 'react';
import { labZoomAt } from '../canvas/camera';
import type { ViewportSize, WorldFrame } from '../canvas/worldSpec';
import type { ViewTransform2D } from '../instrument/types';
import type { LoupeRenderArgs } from './lite/types';

/** Props for `<DomLoupe>`. */
export interface DomLoupeProps {
  aim: LoupePoint;
  factor: number;
  mode: LoupeMode;
  /** One number for a round or square lens, or a width and a height. */
  diameter: LoupeSize;
  /** The host the instrument draws into, which the stage reproduces. */
  size: ViewportSize;
  /** The trial's own camera. */
  view: ViewTransform2D;
  frame?: WorldFrame;
  render: (args: LoupeRenderArgs) => React.ReactNode;
}

/**
 * Paints a lens over DOM content by asking its `render` to draw it again
 * at a magnified camera.
 *
 * The stage is a full copy of the host, so the instrument's own layout still
 * holds; the camera is composed about the aimed point, which keeps that point
 * where it already was, and the stage is then slid by half the lens less `aim`
 * to bring it to the middle of the lens.
 */
export function DomLoupe({
  aim,
  factor,
  mode,
  diameter,
  size,
  view,
  frame,
  render,
}: DomLoupeProps) {
  const { width, height } = loupeExtent(diameter);
  const style: CSSProperties = {
    width: `${size.width}px`,
    height: `${size.height}px`,
    transform: `translate(${width / 2 - aim.x}px, ${height / 2 - aim.y}px)`,
  };
  return (
    <div className="lk-loupe__stage" style={style}>
      {render({
        view: labZoomAt(view, factor, aim, { frame }),
        factor,
        mode,
        size,
      })}
    </div>
  );
}
