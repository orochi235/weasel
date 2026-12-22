import { useCallback, useEffect, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactElement } from 'react';
import { DEG_TO_RAD, wrapPositive, type Point } from '@weasel-js/geom';
import { Along, type AlongArc } from '@weasel-js/ui/components/Along';
import { PrefsBar } from '@weasel-js/ui/components/PrefsBar';
import { Button } from '@weasel-js/ui/components/Button';
import { Slider, type Thumb } from '@weasel-js/ui/components/Slider';
import { actionsSchema, LabActions } from '../common/labActions';
import { LENS_IMAGE } from './lensImage';
import { num, Readouts } from '../common/Readouts';
import { readLocal, writeLocal } from '@weasel-js/storage';
import lab from '../common/lab.stories.module.css';
import s from './LensRim.stories.module.css';

/** The knobs the lab reads. */
export interface LensRimConfig {
  size: number;
  /** Degrees the lens and everything on its rim is turned clockwise. */
  turn: number;
  actions: number;
  overflow: 'scroll' | 'menu';
  /** Outline each rim item, its glyph, its spot and its up. */
  boxes: boolean;
}

const ZOOM_STOPS = [1, 2, 4, 8].map((v) => ({ value: v, label: `${v}×` }));
// Marks are shares of the picture across, so one marks the same spot at any lens size.
const SAVED = 'weasel-lens-rim-lab-v2';
/** The most marks the lens keeps, and saves: a new one past it drops the oldest. */
export const MARK_LIMIT = 100;

/** `marks` with `p` added, the oldest let go past {@link MARK_LIMIT}. */
export function withMark(marks: readonly Point[], p: Point): Point[] {
  return [...marks, p].slice(-MARK_LIMIT);
}

/** The marks saved under {@link SAVED}, or none: a list of anything else, and any entry not a point, is let go. */
export function savedMarks(raw: unknown): Point[] {
  if (!Array.isArray(raw)) return [];
  const isPoint = (m: unknown): m is Point =>
    typeof m === 'object' && m !== null && Number.isFinite((m as Point).x) && Number.isFinite((m as Point).y);
  return raw.filter(isPoint).slice(-MARK_LIMIT);
}

/** The rim arcs, turned with the lens: the bar across the top, the zoom across the bottom. */
export function rimArcs(turn: number): { top: AlongArc; bottom: AlongArc } {
  return {
    top: { start: wrapPositive(300 + turn, 360), end: wrapPositive(60 + turn, 360), inset: 18 },
    bottom: { start: wrapPositive(240 + turn, 360), end: wrapPositive(120 + turn, 360), direction: 'ccw', inset: 16 },
  };
}

/** The point in the picture's own px under client point `client`, for a lens `size` px across, turned and zoomed. */
export function pictureAt(client: Point, lens: DOMRect, size: number, turn: number, zoom: number): Point {
  const dx = client.x - (lens.left + lens.width / 2);
  const dy = client.y - (lens.top + lens.height / 2);
  const rad = -turn * DEG_TO_RAD;
  const x = (dx * Math.cos(rad) - dy * Math.sin(rad)) / zoom;
  const y = (dx * Math.sin(rad) + dy * Math.cos(rad)) / zoom;
  return { x: x + size / 2, y: y + size / 2 };
}

/**
 * A round lens filled with a picture, a Bar of actions along its top rim and its zoom Slider along the bottom, both
 * turned and sized with it. The rim's controls take only their own presses: a press anywhere else in the lens goes
 * through to the picture, which marks the spot in its own coordinates, so a mark stays put under a turn or a zoom.
 */
export function LensRimView({ config }: { config: LensRimConfig }): ReactElement {
  const { size, turn } = config;
  const [zoom, setZoom] = useState<Thumb[]>([{ value: 1 }]);
  const [marks, setMarks] = useState<Point[]>(() => savedMarks(readLocal(SAVED)));
  const [pressed, setPressed] = useState('—');
  useEffect(() => void writeLocal(SAVED, marks), [marks]);
  const onPress = useCallback((key: string) => setPressed(key), []);
  const z = zoom[0]!.value;
  const { top, bottom } = rimArcs(turn);

  const mark = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const lens = e.currentTarget.getBoundingClientRect();
    const at = pictureAt({ x: e.clientX, y: e.clientY }, lens, size, turn, z);
    setMarks((prev) => withMark(prev, { x: at.x / size, y: at.y / size }));
    setPressed('picture');
  };
  const vars = { '--lens': `${size}px`, '--turn': `${turn}deg`, '--zoom': String(z) } as CSSProperties;
  const last = marks.at(-1);

  return (
    <LabActions onPress={onPress}>
      <div className={lab.lab}>
        <div className={`${lab.stack} ${lab.main}`}>
          <div className={s.lens} style={vars} data-lens>
            <div className={s.window} onPointerDown={mark} data-lens-picture>
              <div className={s.picture}>
                <img className={s.image} src={LENS_IMAGE} alt="" draggable={false} />
                {marks.map((m, i) => (
                  <span key={i} className={s.mark} data-mark style={{ '--x': `${m.x * size}px`, '--y': `${m.y * size}px` } as CSSProperties} />
                ))}
              </div>
              <div className={s.rim} />
            </div>
            <Along arc={top} className={config.boxes ? lab.boxes : undefined}>
              <PrefsBar label="Lens" schema={actionsSchema(config.actions, 'Lens')} overflow={config.overflow} />
            </Along>
            <Along arc={bottom}>
              <Slider aria-label="Zoom" min={1} max={8} stops={ZOOM_STOPS} spacing="even" snap="strict" thumbs={zoom} onInput={setZoom} />
            </Along>
          </div>
          <Button size="sm" onClick={() => setMarks([])}>Clear marks</Button>
        </div>
        <div className={`${lab.stack} ${lab.side}`}>
          <Readouts
            title="Lens"
            rows={[
              { id: 'zoom', label: 'zoom', value: `${z}×` },
              { id: 'turn', label: 'turned', value: `${num(turn, 5, 0)}°` },
              { id: 'pressed', label: 'last press', value: pressed },
              { id: 'marks', label: 'marks', value: String(marks.length) },
              { id: 'last-mark', label: 'last mark', value: last ? `${num(last.x * size, 6, 1)}, ${num(last.y * size, 6, 1)}` : '—' },
            ]}
          />
          <p className={lab.note}>
            Press anywhere inside the lens but on the rim&apos;s controls: the press reaches the picture and marks it,
            in the picture&apos;s own px, so the marks turn and zoom with it.
          </p>
        </div>
      </div>
    </LabActions>
  );
}
