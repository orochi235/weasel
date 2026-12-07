import { useState, type CSSProperties, type ReactElement } from 'react';
import { Along } from '@weasel-js/ui/components/Along';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import type { ControlSize } from '@weasel-js/ui/components/ControlSize';
import s from './SegmentsArc.stories.module.css';

/** The knobs the segmented-controls-on-an-arc lab reads. */
export interface SegmentsArcConfig {
  variant: 'default' | 'flat' | 'minimal';
  size: ControlSize;
  sweep: number;
  direction: 'cw' | 'ccw';
  count: number;
  box: number;
}

export const SEGMENTS_ARC_DEFAULTS: SegmentsArcConfig = { variant: 'default', size: 'md', sweep: 120, direction: 'cw', count: 4, box: 320 };

const WORDS = ['Move', 'Scale', 'Rotate', 'Skew', 'Warp', 'Bend', 'Twist', 'Shear'];

/**
 * `SegmentedBar`s laid on one circle: a single-mode one on its top arc, a multiple-mode one with a mixed segment on its
 * bottom arc, a momentary one down its right side, and an each-mode one down its left.
 */
export function SegmentsArcView({ config }: { config: SegmentsArcConfig }): ReactElement {
  const { variant, size, sweep, direction, count, box } = config;
  const words = WORDS.slice(0, count);
  const [tool, setTool] = useState<string | null>(words[1] ?? null);
  const shownTool = tool !== null && words.includes(tool) ? tool : (words[0] ?? null);
  const [snap, setSnap] = useState({ grid: true, guides: false });
  const [styles, setStyles] = useState<string[]>(['Bold']);
  // A segment the user sets is no longer mixed.
  const [mixed, setMixed] = useState<string[]>(['Italic']);
  const setStyle = (next: string[]): void => {
    setMixed((was) => was.filter((v) => next.includes(v) === styles.includes(v)));
    setStyles(next);
  };
  const [pressed, setPressed] = useState('—');
  const span = `${sweep}deg` as const;
  const common = { variant: variant === 'default' ? undefined : variant, size: size === 'md' ? undefined : size } as const;

  return (
    <div className={s.page}>
      <div className={s.box} style={{ '--box': `${box}px` } as CSSProperties}>
        <Along arc={{ at: 0, span, direction, inset: 24 }}>
          <SegmentedBar aria-label="Tool" items={words.map((w) => ({ value: w, label: w }))} value={shownTool} onChange={setTool} {...common} />
        </Along>
        <Along arc={{ at: 180, span, direction, inset: 24 }}>
          <SegmentedBar
            mode="multiple"
            aria-label="Style"
            items={['Bold', 'Italic', 'Under'].map((w) => ({ value: w, label: w }))}
            value={styles}
            mixedValues={mixed}
            onChange={setStyle}
            {...common}
          />
        </Along>
        <Along arc={{ at: 90, span: `${Math.min(sweep, 100)}deg`, direction, inset: 24 }}>
          <SegmentedBar mode="momentary" aria-label="Edit" items={['Cut', 'Copy', 'Paste'].map((w) => ({ value: w, label: w, onAction: () => setPressed(w) }))} {...common} />
        </Along>
        <Along arc={{ at: 270, span: `${Math.min(sweep, 100)}deg`, direction, inset: 24 }}>
          <SegmentedBar
            mode="each"
            aria-label="Snap"
            items={(['grid', 'guides'] as const).map((key) => ({
              value: key,
              label: key === 'grid' ? 'Grid' : 'Guides',
              selected: snap[key],
              onChange: (on: boolean) => setSnap((was) => ({ ...was, [key]: on })),
            }))}
            {...common}
          />
        </Along>
      </div>
      <p data-readout="pressed">Pressed: {pressed}</p>
    </div>
  );
}
