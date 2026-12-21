import { angle, kit, mix, quat, sum, vec, type Channel, type Mix } from '@msb235/blits';

export type Out = { v: number[] };

/** One subject's value, kept current in place. Valid until the subject's last voice stops. */
export interface Reader {
  /** The array holding the subject's axes as the last `frame` read them, from `at` on. It is
   *  shared with other subjects and valid until the next `frame`. */
  readonly cols: Float64Array;
  /** Where the subject's axes start in `cols`. */
  readonly at: number;
  /** How many voices reach it: 0 once the last has left, and it reads what it showed then. */
  readonly refs: number;
}

/** One subject of a lane: what `pull` reads for it, summed over every voice reaching it. */
export interface Slot extends Reader {
  cols: Float64Array;
  at: number;
  key: unknown;
  lane: Lane;
  /** How many voices reach it. */
  refs: number;
  /** Its place in the lane's `keys`; -1 while no frame has read it. */
  index: number;
  /** What `cols` points at while `index` is -1. */
  held: Float64Array;
  /** A number its owner gave it, kept beside it in the lane's `tags`; -1 where it gave none. */
  tag: number;
}

/** Where a subject's voices run, for one kept apart from the rest with as many axes. */
export interface LanePlace {
  /** Subjects naming one group share a lane no other subject is in. */
  group: object;
  /** Kept in the lane's `tags` at the subject's place. */
  tag: number;
}

/** A group's lane as the last frame read it: `count` subjects, subject `j`'s axes in `cols`
 *  from `j * axes` and its tag at `tags[j]`. Valid until a subject joins or leaves. */
export interface LaneColumns {
  cols: Float64Array;
  tags: Int32Array;
  count: number;
}

/** One mix per axis count, since a kit's channel width is fixed, and one more per group. */
export interface Lane {
  /** What the lane is kept under: its group, or its axis count and angle axes. */
  key: unknown;
  axes: number;
  /** Its angle axes and rotations, as {@link Lanes.join} takes them: each list joined by commas, the two by `|`. */
  angles: string;
  /** The first axis of each of its rotations. */
  rotations: readonly number[];
  mix: Mix<unknown, Out>;
  /** The subjects `pull` reads, by place. Joins wait in `pending` until the next `frame`. */
  keys: unknown[];
  /** Each place's slot, beside `keys`. */
  slots: Slot[];
  /** Each place's tag, beside `keys`. */
  tags: Int32Array;
  pending: Set<Slot>;
  dirty: boolean;
  /** Frames in a row it has had no subjects at; it retires at the second. */
  idle: number;
  cols: { v: Float64Array };
}

export interface Lanes {
  /** The slot for `key`, made if absent and showing `held` until a frame reads it. Counts one
   *  more voice reaching it. `angles` are the indexes of its axes that are angles in radians. */
  join(axes: number, key: unknown, held: ArrayLike<number>, angles?: readonly number[], rotations?: readonly number[]): Slot;
  /** The lane of `group` as the last frame read it; null where it has none. */
  columns(group: object): LaneColumns | null;
  /** Counts one voice fewer reaching `slot`. At none it leaves its lane, and the mix forgets
   *  the subject. */
  leave(slot: Slot): void;
  /** Syncs every lane to `time` and reads its subjects. */
  frame(time: number): void;
  /** Lets go of the slots whose last voice left since the last frame, as `frame` does, and of
   *  every lane left empty: for an animator halted before its next frame. */
  sweep(): void;
  /** How fast the voices tagged `tag` move `key`, as its lane read them at the last frame; null
   *  where none do. */
  velocity(key: unknown, tag: string): number[] | null;
}

/** A mix of one `axes`-wide channel, `v`, that sums its voices: what each lane plays on. Axes
 *  named in `angles` are angles in radians, which blits takes the short way round. */
export function createLaneMix(
  axes: number, angles: readonly number[] = [], rotations: readonly number[] = [],
): Mix<unknown, Out> {
  if (angles.length === 0 && rotations.length === 0) return mix<unknown, Out>(kit<Out>({ v: vec(axes, sum()) }));
  const turn = angle({ turn: 2 * Math.PI });
  const turns = new Set(angles);
  const blocks = new Set(rotations);
  // A rotation is one 4-wide member of the vec, which composes it by the Hamilton product.
  const each: Channel<unknown>[] = [];
  for (let i = 0; i < axes; i++) {
    if (blocks.has(i)) { each.push(quat() as Channel<unknown>); i += 3; }
    else each.push((turns.has(i) ? turn : sum()) as Channel<unknown>);
  }
  // A lone rotation skips the vec, which would copy it out and back on every fold.
  const v = axes === 4 && blocks.size === 1 ? each[0]! : vec(each as never);
  return mix<unknown, Out>(kit<Out>({ v: v as unknown as Channel<number[]> }));
}

/** A list of axes as a lane keeps it: sorted, joined by commas. */
const listKey = (list: readonly number[] | undefined): string =>
  list && list.length > 0 ? [...list].sort((a, b) => a - b).join(',') : '';
/** `angles` and `rotations` as a lane keeps them; '' for neither. */
const angleKey = (angles: readonly number[] | undefined, rotations?: readonly number[]): string => {
  const r = listKey(rotations);
  return r === '' ? listKey(angles) : `${listKey(angles)}|${r}`;
};
const listOf = (key: string): number[] => (key === '' ? [] : key.split(',').map(Number));

/** Takes `s` out of its lane's places, moving the last one into the gap. */
function depart(s: Slot): void {
  const l = s.lane;
  l.dirty = true;
  if (s.index < 0) { l.pending.delete(s); return; }
  const lastKey = l.keys.pop()!;
  const moved = l.slots.pop()!;
  if (moved === s) return;
  const n = l.axes;
  const from = l.keys.length * n;
  l.cols.v.copyWithin(s.index * n, from, from + n);
  l.keys[s.index] = lastKey;
  l.slots[s.index] = moved;
  l.tags[s.index] = moved.tag;
  moved.index = s.index;
  moved.at = s.index * n;
}

/** Gives the lane's waiting subjects their places. */
function rebuild(l: Lane): void {
  const keys = l.keys.slice();
  const had = keys.length;
  for (const s of l.pending) {
    s.index = keys.length;
    s.at = s.index * l.axes;
    s.cols = l.cols.v;
    keys.push(s.key);
    l.slots.push(s);
  }
  l.pending.clear();
  l.keys = keys;
  if (l.tags.length < keys.length) {
    const tags = new Int32Array(Math.max(keys.length, l.tags.length * 2));
    tags.set(l.tags);
    l.tags = tags;
  }
  for (let i = had; i < keys.length; i++) l.tags[i] = l.slots[i]!.tag;
  if (l.cols.v.length !== keys.length * l.axes) {
    l.cols = { v: new Float64Array(keys.length * l.axes) };
    for (const s of l.slots) s.cols = l.cols.v;
  }
  l.dirty = false;
}

/** `placeOf` answers the lane a subject is kept in, for one kept apart from the rest. */
export function createLanes(placeOf?: (key: object) => LanePlace | undefined): Lanes {
  const lanes = new Map<unknown, Lane>();
  const slots = new Map<unknown, Slot>();
  /** Slots whose last voice left since the last frame. */
  const gone: Slot[] = [];
  let now = 0;

  const laneOf = (axes: number, angles: string, group: object | undefined): Lane => {
    const key = group ?? (angles === '' ? axes : `${axes}:${angles}`);
    let l = lanes.get(key);
    if (!l) {
      const [a = '', r = ''] = angles.split('|');
      const m = createLaneMix(axes, listOf(a), listOf(r));
      m.sync(now);
      l = {
        key, axes, angles, rotations: listOf(r), mix: m, keys: [], slots: [], tags: new Int32Array(0), pending: new Set(),
        dirty: false, idle: 0, cols: { v: new Float64Array(0) },
      };
      lanes.set(key, l);
    }
    return l;
  };

  const sweep = (): void => {
    for (const s of gone) {
      s.held.fill(0);
      for (const at of s.lane.rotations) s.held[at + 3] = 1;
    }
    gone.length = 0;
  };

  return {
    sweep() {
      sweep();
      // No frame follows to retire them: a table's lane holds the table until one does.
      for (const l of [...lanes.values()]) if (l.keys.length === 0 && l.pending.size === 0) lanes.delete(l.key);
    },
    join(axes, key, held, angles, rotations) {
      const turns = angleKey(angles, rotations);
      const had = slots.get(key);
      if (had) {
        if (had.lane.axes !== axes || had.lane.angles !== turns) {
          throw new Error(`codec: a subject on ${had.lane.axes} axes was given a voice on ${axes}, or other angles or rotations`);
        }
        had.refs += 1;
        return had;
      }
      const place = typeof key === 'object' && key !== null ? placeOf?.(key) : undefined;
      const lane = laneOf(axes, turns, place?.group);
      if (lane.axes !== axes || lane.angles !== turns) {
        throw new Error(`codec: a group on ${lane.axes} axes was given a subject on ${axes}, or other angles or rotations`);
      }
      const own = Float64Array.from(held);
      const s: Slot = { key, lane, refs: 1, index: -1, held: own, cols: own, at: 0, tag: place?.tag ?? -1 };
      slots.set(key, s);
      lane.pending.add(s);
      lane.dirty = true;
      return s;
    },
    leave(s) {
      s.refs -= 1;
      if (s.refs > 0) return;
      // Whoever holds it reads what it showed as its last voice left, until the next frame.
      const n = s.lane.axes;
      s.held.set(s.cols.subarray(s.at, s.at + n));
      s.lane.mix.drop(s.key);
      depart(s);
      s.cols = s.held;
      s.at = 0;
      gone.push(s);
      slots.delete(s.key);
    },
    frame(time) {
      now = time;
      sweep();
      for (const l of lanes.values()) {
        if (l.dirty) rebuild(l);
        if (l.keys.length === 0 && ++l.idle >= 2) {
          lanes.delete(l.key);
          continue;
        }
        l.mix.sync(time);
        if (l.keys.length === 0) continue;
        l.idle = 0;
        l.mix.pull(l.keys, l.cols);
      }
    },
    velocity(key, tag) {
      const v = slots.get(key)?.lane.mix.velocity(key, { tag, channel: 'v' });
      return v === undefined ? null : typeof v === 'number' ? [v] : v.slice();
    },
    columns(group) {
      const l = lanes.get(group);
      return l ? { cols: l.cols.v, tags: l.tags, count: l.keys.length } : null;
    },
  };
}
