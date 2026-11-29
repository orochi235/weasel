import { renameCluster, setParam, type EffectDoc, type EffectParam, type EffectParamControl } from '@weasel-js/diagram/effect';
import { PropertyField, PropertyList, PropertyNote, PropertyPanel } from '@weasel-js/ui/components/Properties';
import type { ReactElement } from 'react';
import type { PipelineDoc } from './usePipelineDoc';

export interface ParamPanelProps {
  doc: EffectDoc;
  /** The selected stage's id, or null. */
  selected: string | null;
  /** The picked cluster's id, shown while no stage is selected. */
  cluster?: string | null;
  change: PipelineDoc['change'];
  preview: PipelineDoc['preview'];
  cancel: PipelineDoc['cancel'];
}

interface ParamEdit {
  set: (c: EffectParamControl) => void;
  show: (c: EffectParamControl) => void;
  cancel: () => void;
}

/** The field for one param: its control's kind, or its display value read-only when it has none. */
function ParamField({ param, edit }: { param: EffectParam; edit: ParamEdit }): ReactElement {
  const { set, show, cancel } = edit;
  const c = param.control;
  const label = param.label;
  switch (c?.kind) {
    case 'number':
      return (
        <PropertyField
          kind="number" control="slider" label={label} value={c.value}
          {...(c.min !== undefined ? { min: c.min } : {})}
          {...(c.max !== undefined ? { max: c.max } : {})}
          {...(c.step !== undefined ? { step: c.step } : {})}
          {...(c.unit !== undefined ? { unit: c.unit } : {})}
          onChange={(value) => set({ ...c, value })}
          onInput={(value) => show({ ...c, value })}
          onCancel={cancel}
        />
      );
    case 'enum':
      return (
        <PropertyField
          kind="enum" control="select" label={label} value={c.value}
          options={c.options.map((o) => ({ value: o.value, label: o.label ?? o.value }))}
          onChange={(value) => set({ ...c, value })}
        />
      );
    case 'boolean':
      return <PropertyField kind="boolean" control="switch" label={label} value={c.value} onChange={(value) => set({ ...c, value })} />;
    case 'string':
      return <PropertyField kind="string" control="input" label={label} value={c.value} onChange={(value) => set({ ...c, value })} />;
    case undefined:
      return <PropertyField kind="string" label={label} value={param.value} readOnly onChange={() => {}} />;
  }
}

/** The selected stage's params, each edited through its control and recorded as 'Set <label>'; with no
 *  stage selected, the picked cluster's name, recorded as 'Rename group'. */
export function ParamPanel({ doc, selected, cluster, change, preview, cancel }: ParamPanelProps): ReactElement {
  const picked = selected === null && cluster != null ? doc.pipeline.clusters?.find((g) => g.id === cluster) : undefined;
  if (picked !== undefined) {
    return (
      <PropertyPanel title="Group">
        <PropertyList>
          <PropertyField
            kind="string" control="input" label="Name" value={picked.label ?? ''}
            onChange={(name) => change(renameCluster(doc, picked.id, name), 'Rename group')}
          />
        </PropertyList>
      </PropertyPanel>
    );
  }
  const stage = selected === null ? undefined : doc.pipeline.stages.find((s) => s.id === selected);
  const params = stage?.params ?? [];
  return (
    <PropertyPanel title={stage ? `${stage.title} params` : 'Params'}>
      <PropertyList>
        {stage === undefined && <PropertyNote>Select a stage to edit its params.</PropertyNote>}
        {stage !== undefined && params.length === 0 && <PropertyNote>This stage has no params.</PropertyNote>}
        {stage !== undefined && params.map((p, i) => {
          // By position: two params without ids may share a label.
          const edit: ParamEdit = {
            set: (control) => change(setParam(doc, stage.id, i, control), `Set ${p.label}`),
            show: (control) => preview(setParam(doc, stage.id, i, control)),
            cancel,
          };
          return <ParamField key={`${stage.id}:${i}`} param={p} edit={edit} />;
        })}
      </PropertyList>
    </PropertyPanel>
  );
}
