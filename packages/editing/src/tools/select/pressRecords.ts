import type { SelectionApi } from '@weasel-js/routing';

/** What a select press decided: the node it hit before any group above it was considered, null for none, and the
 *  identity of that press. */
export interface PressRecord {
  hit: string | null;
  pressId: number;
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
  /** The recorded hit for this press, if the select tool handled it. */
  at(selection: SelectionApi | undefined, pressId: number | undefined): string | null | undefined {
    const rec = selection && pressId !== undefined ? records.get(selection) : undefined;
    return rec?.pressId === pressId ? rec?.hit : undefined;
  },
};
