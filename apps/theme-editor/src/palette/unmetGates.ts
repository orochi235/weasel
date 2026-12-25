import { floorDegrees, hasHue, hueGap, type Constraints, type Palette, type Stats } from '@weasel-js/theme/engine';

export type { Stats };

/** Whether `stats` clears a distance or contrast gate; undefined for a gate set to 0, which is off. */
export function gateVerdict(c: Constraints, stats: Stats, gate: 'minContrast' | 'minDistance' | 'minSurfaceDistance'): 'ok' | 'bad' | undefined {
  if (!(c[gate] > 0)) return undefined;
  // Exact, as the generator's own check is: any slack here calls a gate met beside a palette marked infeasible.
  return stats[gate] < c[gate] ? 'bad' : 'ok';
}

/**
 * What to say over a palette marked infeasible: a heading claiming only what is known, and what it misses.
 *
 * `feasible: false` has three causes. More anchors than `count` skip the search, and no gate is to blame. A search
 * that found nothing leaves an even ring that was never compared for closeness. And a search that succeeded can
 * still be moved out of the gates by equalizing. So the heading never says no arrangement exists, nor that what is
 * shown came closest. `palette` is null where the caller did not run the generator itself, and the misses go unnamed.
 */
export function infeasibility(
  c: Constraints,
  palette: Pick<Palette, 'stats' | 'swatches'> | null,
): { heading: string; details: string[] } {
  const over = overPinned(c);
  if (over) return { heading: 'More colors are pinned than the count allows.', details: [over] };
  const details = palette ? unmetGates(c, palette) : [];
  return { heading: 'This palette misses its gates.', details: details.length > 0 ? details : ['Loosen a gate or ask for fewer colors.'] };
}

/**
 * Which gates the palette shown misses, and by how much.
 *
 * "Infeasible" on its own leaves you dragging sliders to find out which one
 * bound — and past about twenty colors more than one usually does.
 */
export function unmetGates(c: Constraints, palette: Pick<Palette, 'stats' | 'swatches'>): string[] {
  const { stats } = palette;
  // The generator drops anchors past `count` and never searches, so no gate is to blame.
  const over = overPinned(c);
  if (over) return [over];
  const out: string[] = [];
  const floor = floorDegrees(c);
  if (floor > 0 && stats.minHueGap < floor) {
    const [reached, of] = shortfall(stats.minHueGap, 0, floor, 0);
    out.push(`hue gap reaches ${reached}° of the ${of}° asked for`);
  }
  if (gateVerdict(c, stats, 'minContrast') === 'bad') {
    const [reached, of] = shortfall(stats.minContrast, 2, c.minContrast, 1);
    out.push(`contrast reaches ${reached} of ${of}`);
  }
  if (gateVerdict(c, stats, 'minDistance') === 'bad') {
    const [reached, of] = shortfall(stats.minDistance, 3, c.minDistance, 2);
    out.push(`distance between colors reaches ${reached} of ${of}`);
  }
  if (gateVerdict(c, stats, 'minSurfaceDistance') === 'bad') {
    const [reached, of] = shortfall(stats.minSurfaceDistance, 3, c.minSurfaceDistance, 2);
    out.push(`distance from the surface reaches ${reached} of ${of}`);
  }
  const pinned = floor > 0 ? closestPins(c, palette.swatches) : undefined;
  if (pinned && pinned.gap < floor) {
    const [gap, of] = shortfall(pinned.gap, 0, floor, 0);
    out.push(`pinned ${pinned.names[0]} and ${pinned.names[1]} sit ${gap}° apart, so no hue gap can reach ${of}°`);
  }
  return out;
}

function overPinned(c: Constraints): string | undefined {
  const over = c.anchors.length - c.count;
  if (over <= 0) return undefined;
  return `${c.anchors.length} colors are pinned for ${c.count}: add ${over} more ${over === 1 ? 'color' : 'colors'} or unpin ${over}`;
}

/**
 * `reached` and the `floor` it misses, printed at `digits` and `floorDigits` decimals, or at more of both where those
 * round the miss away: 44.8° of 45° must not read "45° of 45°". The floor drops the extra zeros it does not need.
 */
function shortfall(reached: number, digits: number, floor: number, floorDigits: number): [string, string] {
  const floorAt = (d: number) => {
    const text = floor.toFixed(d);
    const point = text.indexOf('.');
    if (point < 0) return text;
    const min = floorDigits === 0 ? point : point + 1 + floorDigits;
    let end = text.length;
    while (end > min && text[end - 1] === '0') end -= 1;
    return text.slice(0, end === point + 1 ? point : end);
  };
  const asked: [string, string] = [reached.toFixed(digits), floor.toFixed(floorDigits)];
  if (Number(asked[0]) < Number(asked[1])) return asked;
  // Ten more digits than asked is past any double's distinct decimals at these magnitudes.
  for (let extra = 1; extra <= 10; extra += 1) {
    const r = reached.toFixed(digits + extra);
    const f = floorAt(digits + extra);
    if (Number(r) < Number(f)) return [r, f];
  }
  return asked;
}

/**
 * The two pins nearest in hue among the colors the generator produced, so equalizing is already applied, and with the
 * grays its hue gap leaves out left out here too.
 */
function closestPins(c: Constraints, swatches: Palette['swatches']): { gap: number; names: [string, string] } | undefined {
  const pins = swatches.filter((s) => s.anchored && s.anchor !== undefined && hasHue(s.lch.C));
  let best: { gap: number; names: [string, string] } | undefined;
  for (let i = 0; i < pins.length; i += 1) {
    for (let j = i + 1; j < pins.length; j += 1) {
      const gap = hueGap(pins[i].lch.H, pins[j].lch.H);
      // The anchor's own name: a swatch's may have been made unique.
      const nameOf = (s: (typeof pins)[number]) => c.anchors[s.anchor as number].name;
      if (!best || gap < best.gap) best = { gap, names: [nameOf(pins[i]), nameOf(pins[j])] };
    }
  }
  return best;
}
