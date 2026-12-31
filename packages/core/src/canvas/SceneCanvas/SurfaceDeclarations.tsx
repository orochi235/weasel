import { CanvasView, type CanvasViewProps } from '../subviews/CanvasView';
import type { AddedView } from './useSceneCanvasHandle';
import { AddedViewRegistrationContext } from '../subviews/viewRegistry';
import { ViewMarker } from '../subviews/ViewMarker';
import type { SurfaceContribution } from '../extension/surfaceContribution';

/** A React key for each of `ids` under `prefix`, a repeated id numbered after its first, so every declaration
 *  mounts and the surface's registry decides which one holds the id. */
function keysFor(prefix: string, ids: readonly string[]): string[] {
  const met = new Map<string, number>();
  return ids.map((id) => {
    const n = met.get(id) ?? 0;
    met.set(id, n + 1);
    // The count goes before the id, which can hold any character, so no id reads as another's repeat.
    return n === 0 ? `${prefix}:${id}` : `${prefix}#${n}:${id}`;
  });
}

/** The views and markers a `<SceneCanvas>` declares on its surface: its
 *  `views` prop, its contributions' views, views added through the handle,
 *  then its contributions' markers. */
export function SurfaceDeclarations({ views, entries, added }: {
  views: readonly CanvasViewProps[] | undefined;
  entries: readonly SurfaceContribution[];
  added: readonly AddedView[];
}) {
  const given = views ?? [];
  const contributed = entries.flatMap((e) => e.views ?? []);
  const markers = entries.flatMap((e) => e.markers ?? []);
  const keys = (prefix: string, list: readonly { id: string }[]) => keysFor(prefix, list.map((v) => v.id));
  const givenKeys = keys('prop', given);
  const contributedKeys = keys('contribution', contributed);
  const markerKeys = keys('marker', markers);
  return (
    <>
      {given.map((v, i) => <CanvasView key={givenKeys[i]} {...v} order={v.order ?? i} />)}
      {contributed.map((v, i) => <CanvasView key={contributedKeys[i]} {...v} order={v.order ?? given.length + i} />)}
      {added.map(({ props, key, mount }) => (
        <AddedViewRegistrationContext.Provider key={`added:${key}`} value={mount}>
          <CanvasView {...props} />
        </AddedViewRegistrationContext.Provider>
      ))}
      {markers.map((m, i) => <ViewMarker key={markerKeys[i]} {...m} />)}
    </>
  );
}
