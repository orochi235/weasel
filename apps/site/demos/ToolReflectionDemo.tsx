import { useMemo, useState } from 'react';
import { SceneCanvas, useScene, WeaselProvider } from '@weasel-js/core';
import { move, pick } from '@weasel-js/editing/presets';
import { solid } from '@weasel-js/paint';
import {
  actionBindings, BETWEEN_GESTURES, buildRouteRegistry, conflictRoute, findScopedConflicts, routesForSpec,
  type ActionsProp, type Conflict, type RegistryEntry,
} from '@weasel-js/routing';
import { useScopedTools } from '@weasel-js/routing/react';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { useRegisteredActions } from '@weasel-js/ui/components/Prefs';
import { DemoStage } from './DemoStage';
import styles from './ToolReflectionDemo.module.css';

const RECTS = [
  { id: 'a', x: 40, y: 60, width: 90, height: 70, fill: { paint: solid('#7fb069') } },
  { id: 'b', x: 170, y: 90, width: 90, height: 70, fill: { paint: solid('#d4a574') } },
  { id: 'c', x: 90, y: 170, width: 90, height: 70, fill: { paint: solid('#7ab8d4') } },
];

/** An app's own action on the key Undo already has. */
const RIVAL: ActionsProp = {
  zoomOut: {
    label: 'Zoom out',
    defaultBinding: { kind: 'key', key: 'z', mods: { mod: true }, phase: BETWEEN_GESTURES },
    invoker: { timing: 'immediate', run: () => {} },
  },
};

function ToolReflectionDemoInner() {
  const scene = useScene({ items: RECTS });
  const [clash, setClash] = useState(false);
  const tools = useScopedTools();
  const actions = useRegisteredActions();

  // Registry tools take turns in the active slot; ambient ones and actions' bindings are live beside it.
  const scopes = useMemo(
    () => ({ registry: tools ? Object.values(tools.registry) : [], ambient: tools?.ambient ?? [], actions }),
    [tools, actions],
  );
  // Every route the conflict scan reads: the tools', then each registered action's own bindings.
  const routes = useMemo(
    () => buildRouteRegistry([
      ...new Set([...scopes.registry, ...scopes.ambient]),
      ...scopes.actions.map((a) => ({ id: a.id, eligibility: {}, bindings: actionBindings(a) })),
    ]),
    [scopes],
  );
  const conflicts = useMemo(() => findScopedConflicts(scopes), [scopes]);

  return (
    <div className={styles.grid}>
      <div className={`${styles.panel} ${styles.routes}`}>
        <h3 className={styles.panelTitle}>Routes</h3>
        <RouteTable routes={routes} />
      </div>
      <div className={`${styles.panel} ${styles.conflictsPanel}`}>
        <h3 className={styles.panelTitle}>Conflicts</h3>
        <Checkbox isSelected={clash} onChange={setClash}>bind another action to the key for Undo</Checkbox>
        <ConflictsReport conflicts={conflicts} />
      </div>
      <div className={`${styles.panel} ${styles.canvasPanel}`}>
        <h3 className={styles.panelTitle}>Canvas</h3>
        <DemoStage width={360} height={280}>
          <SceneCanvas
            className="ckd-canvas"
            features={[pick, move]}
            defaultTools={['hand']}
            scene={scene}
            selection={{ mode: 'multiple' }}
            actions={clash ? RIVAL : undefined}
          />
        </DemoStage>
      </div>
    </div>
  );
}

export function ToolReflectionDemo() {
  return <WeaselProvider><ToolReflectionDemoInner /></WeaselProvider>;
}

function RouteTable({ routes }: { routes: RegistryEntry[] }) {
  return (
    <table className={styles.registry}>
      <thead>
        <tr><th>declared by</th><th>route</th><th>action</th></tr>
      </thead>
      <tbody>
        {routes.map((r, i) => (
          <tr key={i}>
            <td>{r.ownerId}</td>
            {/* Empty for a spec the route grammar cannot name. */}
            <td>{routesForSpec(r.spec).join(', ') || r.gesture}</td>
            <td>{r.actionId}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ConflictsReport({ conflicts }: { conflicts: Conflict[] }) {
  if (conflicts.length === 0) return <p className={styles.conflictsEmpty}>No conflicts.</p>;
  return (
    <ul className={styles.conflicts}>
      {conflicts.map((c, i) => (
        <li key={i}><code>{conflictRoute(c)}</code> claimed by {c.ownerIds.join(', ')}</li>
      ))}
    </ul>
  );
}
