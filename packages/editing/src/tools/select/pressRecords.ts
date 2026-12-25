import type { SelectionApi, WorldPoint } from '@weasel-js/routing';

/** What a select press decided: the node it hit before any group above it was considered, null for none, and where
 *  it landed. */
export interface PressRecord {
  hit: string | null;
  world: WorldPoint;
  viewId: string | null;
}

/**
 * The hit each canvas's last select press took, keyed by its selection as the deferred clicks are, so one select tool
 * installed in several canvases keeps each one's apart. Module-wide because the tool and `group.enter` come from
 * different builds: `group.enter` reads it so a double-click enters the group the press that selected resolved,
 * rather than picking again over a selection that press has already changed.
 */
const records = new WeakMap<SelectionApi, PressRecord>();

export const pressRecords = {
  /** Record a press's hit for `selection`. */
  record(selection: SelectionApi, rec: PressRecord): void {
    records.set(selection, rec);
  },
  /** The recorded hit of a press at `world` in `viewId`'s view: the id or null, or undefined when no press there was
   *  recorded for `selection`. */
  at(selection: SelectionApi | undefined, world: WorldPoint, viewId: string | null | undefined): string | null | undefined {
    const rec = selection ? records.get(selection) : undefined;
    if (!rec || rec.world.x !== world.x || rec.world.y !== world.y || rec.viewId !== (viewId ?? null)) return undefined;
    return rec.hit;
  },
};
