import { plotSchemaOf, type PlotData, type PlotValue } from '@weasel-js/plot';
import { useCallback, useInsertionEffect, useRef, useState, type ReactElement } from 'react';
import { PropertyField, PropertyList, PropertyPanel, PropertySpan, RowScope, Subpanel } from '@weasel-js/ui/components/Properties';
import type { PlotEditAt, PlotEditError } from './editAt';
import { PlotTableView } from './PlotTableView';
import { valueControl } from './valueControl';

/** Props for {@link PlotDataPanel}. */
export interface PlotDataPanelProps {
  /** The chart, any kind. Key the panel by chart identity when switching between charts of the same kind. */
  data: PlotData;
  /** The chart as an edit leaves it, and a name for the edit, for an undo entry. The panel holds no copy: show the
   *  change by passing it back as `data`. A draft can settle on unmount, so check that its target still exists. */
  onChange: (next: PlotData, label: string) => void;
  /** Default `'Data'`. */
  title?: string;
  className?: string;
}

function PlotDataCommit({ data, commit }: { data: PlotData; commit: (data: PlotData) => void }): null {
  useInsertionEffect(() => {
    commit(data);
  }, [commit, data]);
  return null;
}

/**
 * Authors a chart's data, whatever its kind, from the kind's schema (`plotSchemaOf`): a row per field, and a grid
 * per table whose rows can be added, removed, reordered, and opened onto the tables they hold.
 */
export function PlotDataPanel({ data, onChange, title = 'Data', className }: PlotDataPanelProps): ReactElement {
  // An edit's error belongs to the chart it failed on: any other chart passed in drops it, so it does not come back
  // should the host later pass the first chart again.
  const [failed, setFailed] = useState<PlotEditError | null>(null);
  const [shown, setShown] = useState(data);
  if (shown !== data) {
    setShown(data);
    setFailed(null);
  }
  const error = shown === data ? failed : null;
  const schema = plotSchemaOf(data);
  const committed = useRef(data);
  const commit = useCallback((next: PlotData) => { committed.current = next; }, []);
  const edit = (change: (d: PlotData) => PlotData, label: string, at: PlotEditAt) => {
    if (committed.current !== data) return;
    let next: PlotData;
    try {
      next = change(data);
    } catch (e) {
      setFailed({ at, message: e instanceof Error ? e.message : String(e) });
      return;
    }
    setFailed(null);
    if (next !== data) onChange(next, label);
  };
  const fields = schema.fields.filter((f) => f.applies?.(data) !== false);
  return (
    <>
      {/* Commit before the panel's subtree can settle a removed field. */}
      <PlotDataCommit data={data} commit={commit} />
      <PropertyPanel title={title} className={className}>
        <PropertyList>
          {fields.map((field) => {
            const set = (value: PlotValue) => edit((d) => field.set(d, value), `Edit ${field.label.toLowerCase()}`, { kind: 'field', key: field.key });
            const control = valueControl({ ...field, value: field.get(data) }, field.label, set);
            return (
              <RowScope key={`${data.kind}:${field.key}`} error={error?.at.kind === 'field' && error.at.key === field.key ? error.message : undefined}>
                <PropertyField label={field.label} {...control} />
              </RowScope>
            );
          })}
        </PropertyList>
        {schema.tables.map((table) => (
          <Subpanel key={`${data.kind}:${table.key}`} title={table.label}>
            <PropertySpan>
              <PlotTableView data={data} table={table} scope={[]} edit={edit} error={error} />
            </PropertySpan>
          </Subpanel>
        ))}
      </PropertyPanel>
    </>
  );
}
