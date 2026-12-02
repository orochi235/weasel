import { plotSchemaOf, type PlotData, type PlotValue } from '@weasel-js/plot';
import { useState, type ReactElement } from 'react';
import { PropertyField, PropertyList, PropertyNote, PropertyPanel, PropertySpan, Subpanel } from '@weasel-js/ui/components/Properties';
import { PlotTableView } from './PlotTableView';
import { valueControl } from './valueControl';

/** Props for {@link PlotDataPanel}. */
export interface PlotDataPanelProps {
  /** The chart, any kind. */
  data: PlotData;
  /** The chart as an edit leaves it, and a name for the edit, for an undo entry. The panel holds no copy: show the
   *  change by passing it back as `data`. */
  onChange: (next: PlotData, label: string) => void;
  /** Default `'Data'`. */
  title?: string;
  className?: string;
}

/**
 * Authors a chart's data, whatever its kind, from the kind's schema (`plotSchemaOf`): a row per field, and a grid
 * per table whose rows can be added, removed, reordered, and opened onto the tables they hold.
 */
export function PlotDataPanel({ data, onChange, title = 'Data', className }: PlotDataPanelProps): ReactElement {
  // An edit's error belongs to the chart it failed on; a chart passed in from elsewhere drops it.
  const [failed, setFailed] = useState<{ data: PlotData; message: string } | null>(null);
  const error = failed?.data === data ? failed.message : null;
  const schema = plotSchemaOf(data);
  const edit = (change: (d: PlotData) => PlotData, label: string) => {
    let next: PlotData;
    try {
      next = change(data);
    } catch (e) {
      setFailed({ data, message: e instanceof Error ? e.message : String(e) });
      return;
    }
    setFailed(null);
    if (next !== data) onChange(next, label);
  };
  const fields = schema.fields.filter((f) => f.applies?.(data) !== false);
  return (
    <PropertyPanel title={title} className={className}>
      <PropertyList>
        {fields.map((field) => {
          const set = (value: PlotValue) => edit((d) => field.set(d, value), `Edit ${field.label.toLowerCase()}`);
          const control = valueControl({ ...field, value: field.get(data) }, field.label, set);
          return <PropertyField key={field.key} label={field.label} {...control} />;
        })}
        {error !== null && <PropertyNote>{error}</PropertyNote>}
      </PropertyList>
      {schema.tables.map((table) => (
        <Subpanel key={table.key} title={table.label}>
          <PropertySpan>
            <PlotTableView data={data} table={table} scope={[]} edit={edit} />
          </PropertySpan>
        </Subpanel>
      ))}
    </PropertyPanel>
  );
}
