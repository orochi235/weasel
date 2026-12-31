import type { DrawCommand } from '@weasel-js/renderer';
import type { Dims } from 'core/layers/render';
import type { View } from '@weasel-js/geom';
import type { CanvasDebugSink, DebugSnapshot } from './types';
import type { DebugSink } from '@weasel-js/routing';

/** Where an inset view paints, for the overlay to draw its records there. */
export interface DebugViewPlacement {
  /** The inset's size in CSS pixels. */
  size: { width: number; height: number };
  /** Draw through the inset's camera, clipped and placed as the inset is. */
  render(draw: (view: View, dims: Dims) => DrawCommand[]): DrawCommand[];
}

/** What one inset view recorded in a paint, and where it painted. */
export interface DebugViewSnapshot {
  id: string;
  placement: DebugViewPlacement;
  records: DebugSnapshot;
}

/** The sink a surface owns: it also drops the records of features turned off, and is told its size. */
export interface ManagedDebugSink extends CanvasDebugSink {
  forgetDisabled(): void;
  setDebugSize(size: DebugViewPlacement['size']): void;
}
interface Scope {
  sink: ManagedDebugSink;
  placement?: DebugViewPlacement;
}

interface DebugViews {
  scope(id: string, placement?: DebugViewPlacement): DebugSink;
  release(id: string): void;
  begin(): void;
  end(): void;
  forgetDisabled(): void;
  snapshot(): DebugViewSnapshot[];
}

const owners = new WeakMap<DebugSink, DebugViews>();

export function debugViews(create: () => ManagedDebugSink): DebugViews {
  const scopes = new Map<string, Scope>();
  const visible = new Set<string>();
  let painting = false;
  const manager: DebugViews = {
    scope(id: string, placement?: DebugViewPlacement): DebugSink {
      let view = scopes.get(id);
      if (!view) {
        view = { sink: create() };
        scopes.set(id, view);
        owners.set(view.sink, manager);
        if (painting) view.sink.beginFrame(placement?.size);
      }
      if (placement) {
        view.placement = placement;
        view.sink.setDebugSize(placement.size);
        visible.add(id);
      }
      return view.sink;
    },
    release(id: string) {
      scopes.delete(id);
      visible.delete(id);
    },
    begin() {
      painting = true;
      visible.clear();
      for (const view of scopes.values()) view.sink.beginFrame();
    },
    end() {
      painting = false;
      for (const view of scopes.values()) view.sink.endFrame?.();
    },
    forgetDisabled() {
      for (const view of scopes.values()) view.sink.forgetDisabled();
    },
    snapshot(): DebugViewSnapshot[] {
      const snapshots: DebugViewSnapshot[] = [];
      for (const id of visible) {
        const view = scopes.get(id);
        if (view?.placement) snapshots.push({ id, placement: view.placement, records: view.sink.snapshot() });
      }
      return snapshots;
    },
  };
  return manager;
}

export function registerDebugViews(sink: DebugSink, views: DebugViews): void {
  owners.set(sink, views);
}

export function debugInView(
  sink: DebugSink | null | undefined, id: string, placement?: DebugViewPlacement,
): DebugSink | null {
  if (!sink) return null;
  return owners.get(sink)?.scope(id, placement) ?? sink;
}

export function releaseDebugView(sink: DebugSink | null, id: string): void {
  if (sink) owners.get(sink)?.release(id);
}
