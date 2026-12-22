import { clamp, runPlaceAt, type TrackRun } from '@weasel-js/geom';
import { forwardRef, type Ref } from 'react';
import { bendAt, runStretchD } from '../Along/runBend';
import type { RunSlotHost } from '../Along/runSlots';
import s from './Tabs.module.css';

/** Props for {@link TabRule}. */
export interface TabRuleProps {
  run: TrackRun;
  host: RunSlotHost;
  /** The lit tab's key, or null. */
  selected: string | null;
  /** Px along the run where a dragged tab would land, or null. */
  drop?: number | null;
}

/** Which way a run's tabs stand off their rule at `g`: toward their up where the run bends that way, else away from
 *  it, as each tab's own bevel opens (`insideOf`). */
export function ruleSideAt(run: TrackRun, g: number): 1 | -1 {
  return bendAt(run, g) === 1 ? 1 : -1;
}

/** Path data for the rule along `run`, `half` px to the inside of the bend: in pieces that change side where an
 *  S-shaped run's bend does, so each stretch lies under the tabs on it. */
export function ruleLineD(run: TrackRun, half: number, start = 0, end = run.length): string {
  const steps = Math.max(1, Math.ceil(run.length / 4));
  const pieces: string[] = [];
  let from = 0;
  let side = ruleSideAt(run, 0.5 / steps);
  for (let i = 1; i <= steps; i++) {
    const next = i === steps ? side : ruleSideAt(run, (i + 0.5) / steps);
    if (next === side && i < steps) continue;
    const to = (run.length * i) / steps;
    const clippedFrom = Math.max(start, from);
    const clippedTo = Math.min(end, to);
    if (clippedTo > clippedFrom) pieces.push(runStretchD(run, clippedFrom, clippedTo, side * half));
    from = to;
    side = next;
  }
  return pieces.join(' ');
}

/**
 * The rule a run of tabs stands on, drawn along the run on the inside of its bend, half the tabs' thickness off it:
 * the line a straight tab list draws as its bottom border. The lit tab's marker lies on it across that tab's stretch,
 * and a drop mark stands across the row where a dragged tab would land.
 */
export const TabRule = forwardRef(function TabRule(
  { run, host, selected, drop = null }: TabRuleProps,
  ref: Ref<SVGSVGElement>,
) {
  const half = host.thickness / 2;
  const place = selected === null ? undefined : host.placeOf(selected);
  let marker: string | null = null;
  if (place !== undefined && place.clipped !== 'past') {
    const center = place.at * run.length;
    const reach = host.lengthOf(selected!) / 2;
    const from = clamp(center - reach, 0, run.length);
    const to = clamp(center + reach, 0, run.length);
    // Laid half its own width onto the tabs' side, so it covers the rule and reads as part of the lit tab.
    if (to > from) marker = ruleLineD(run, half - 0.5, from, to);
  }
  return (
    <svg className={s.rule} aria-hidden="true" ref={ref}>
      <path className={s.ruleLine} data-tab-rule="" d={ruleLineD(run, half)} />
      {marker !== null && <path className={s.ruleMarker} data-tab-marker="" d={marker} />}
      {drop !== null && <path className={s.ruleDrop} data-tab-drop="" d={dropD(run, drop, half)} />}
    </svg>
  );
});

/** A mark standing across the row at `at` px along `run`, as thick as the row. */
function dropD(run: TrackRun, at: number, half: number): string {
  const d = clamp(at, 0, run.length);
  const a = runPlaceAt(run, d, -half).point;
  const b = runPlaceAt(run, d, half).point;
  return `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
}
