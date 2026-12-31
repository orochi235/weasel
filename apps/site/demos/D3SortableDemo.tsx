import { useEffect, useMemo, useRef, useState } from 'react';
import { d3Bind } from '@weasel-js/d3';
import { solid, type Fill, type Stroke } from '@weasel-js/paint';
import { SceneCanvas, WeaselProvider, useScene } from '@weasel-js/core';
import { easeInOutCubic } from '@weasel-js/geom';
import type { RectPose } from '@weasel-js/core';
import { useAnimator } from '@weasel-js/animator/react';
import { Field } from '@weasel-js/ui/components/Field';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { DemoStage } from './DemoStage';

const W = 600, H = 400;
const BAR_W = 40, BAR_STRIDE = 45, ORIGIN_X = 30;
const BASELINE_Y = 350;
const VALUE_SCALE = 22;

interface Item {
  id: string;
  value: number;
  color: string;
}
type LayerId = 'bars';
interface BarData { fill: Fill; stroke: Stroke; value: number }

const BAR_STROKE: Stroke = { paint: solid('#222'), width: 1.5 };

// Out of order, or "index" and "asc" would be the same order; 7 is coprime to 12, so each of 1–12 appears once.
export const INITIAL: Item[] = Array.from({ length: 12 }, (_, i) => ({
  id: `bar-${i}`,
  value: ((i * 7) % 12) + 1,
  color: `hsl(${(i * 360) / 12}, 65%, 60%)`,
}));

type SortKey = 'index' | 'asc' | 'desc' | 'shuffle';
const SORT_KEYS: SortKey[] = ['index', 'asc', 'desc', 'shuffle'];

/** `items` in `key`'s order; `index` keeps the order they were given in. */
export function sortItems(items: readonly Item[], key: SortKey): Item[] {
  const arr = [...items];
  switch (key) {
    case 'index':
      break;
    case 'asc':
      arr.sort((a, b) => a.value - b.value);
      break;
    case 'desc':
      arr.sort((a, b) => b.value - a.value);
      break;
    case 'shuffle': {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      break;
    }
  }
  return arr;
}

function poseFor(d: Item, i: number): RectPose {
  return {
    x: i * BAR_STRIDE + ORIGIN_X,
    y: BASELINE_Y - d.value * VALUE_SCALE,
    width: BAR_W,
    height: d.value * VALUE_SCALE,
  };
}

function D3SortableDemoInner() {
  const [sortKey, setSortKey] = useState<SortKey>('index');
  // Counts presses on `shuffle`, so pressing it again deals a new order.
  const [deal, setDeal] = useState(0);
  const [animating, setAnimating] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `deal` asks for a fresh shuffle
  const items = useMemo(() => sortItems(INITIAL, sortKey), [sortKey, deal]);

  const scene = useScene<BarData, LayerId, RectPose>({
    systemLayers: [{ id: 'bars' }],
    initial: [],
  });
  const animator = useAnimator();
  const firstRunRef = useRef(true);

  // The first join snaps in; each later one transitions with a per-item stagger.
  useEffect(() => {
    const binding = d3Bind(scene, items, {
      key: (d) => d.id,
      animator,
    })
      .pose(poseFor)
      .payload((d) => ({ fill: { paint: solid(d.color) }, stroke: BAR_STROKE, value: d.value }));

    const sel = binding.join();

    if (firstRunRef.current) {
      firstRunRef.current = false;
      return;
    }

    setAnimating(true);
    sel
      .transition()
      .duration(600)
      .ease(easeInOutCubic)
      .delay((_d, i) => i * 30)
      .on('end', () => setAnimating(false))
      .end();
  }, [items, scene, animator]);

  return (
    <div className="ckd-demo">
      <div className="ckd-toolbar">
        <Field orientation="row" label="order:">
          <SegmentedBar
            items={SORT_KEYS.map((k) => ({ value: k, label: k, disabled: animating && sortKey === k }))}
            value={sortKey}
            onChange={(k) => {
              // A press on the order already chosen reports null: it keeps that order, and deals `shuffle` again.
              if (k !== null) setSortKey(k);
              if ((k ?? sortKey) === 'shuffle') setDeal((n) => n + 1);
            }}
            allowDeselect
            size="sm"
          />
        </Field>
        <span className="ckd-hint">
          d3Bind → join → transition().duration(600).ease(easeInOutCubic).delay(i × 30)
          {animating ? ' · animating…' : ''}
        </span>
      </div>
      <DemoStage width={W} height={H}>
        <SceneCanvas className="ckd-canvas" scene={scene} />
      </DemoStage>
    </div>
  );
}

export function D3SortableDemo() {
  return <WeaselProvider><D3SortableDemoInner /></WeaselProvider>;
}
