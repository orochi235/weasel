/**
 * `ingest` — routes externally-arrived content (OS drop, clipboard paste,
 * file picker / `CanvasExtensionApi.ingest`) through the canvas's own
 * handlers, its presets' handlers, and the page-wide registry, tried in
 * `priority` order.
 *
 * Bound ambient with both `drop` and `paste` default bindings, so
 * external content works regardless of the active tool. A tool can still
 * bind `{ kind: 'drop', types: [...] }` itself to intercept (active scope
 * beats ambient).
 *
 * This is the `ingest` preset's action. A canvas with `edit` and without
 * `ingest` answers a paste with `clipboard.pasteEvent` instead, which runs
 * the same `ingestFromEvent` limited to the kit's copied-node payload;
 * `useStandardActions` never registers the two together.
 *
 * Every binding declares every modifier `'optional'`: strict matching would
 * otherwise reject Cmd+V paste and macOS Option-drag drops outright.
 *
 * The dispatcher merges event data into `params`: `items` (IngestItem[]),
 * `via` ('drop' | 'paste'), plus `world` for drops. Absent
 * coords → `point: null`; handlers pick their own placement policy.
 */
import { ANY_MODS } from '@weasel-js/gestures';
import { ActionDisabledReason, defineAction, type ActionDeps } from '@weasel-js/routing';
import {
  couldClaim, handlersFor, runIngest, type ContentHandlerEntry, type IngestCtx, type RunIngestOptions,
} from '@weasel-js/core';
import type { CarriedItem, IngestItem } from '@weasel-js/routing';
import { MOVE_NODES_REQUIRES } from '@weasel-js/core';
import { previewIngest } from '../../ingest/ghost';
import { defaultCommitAdapter, operandMethods } from '@weasel-js/core/engine';
import type { IngestParams } from '@weasel-js/core';

/** The deps {@link ingestFromEvent} reads, and the ones `IngestCtx.deps` carries for a handler
 *  that moves what it inserts with `moveNodes`; an action calling it declares these. */
export const INGEST_REQUIRES = ['insert', 'ingestion', 'snap', ...MOVE_NODES_REQUIRES] as const;

/** The handlers an arrival on the canvas whose deps these are routes through: the
 *  canvas's own and kit ones (the `ingestion` dep's `handlers`), and the registry's. */
export function canvasHandlers(deps: ActionDeps | undefined): ContentHandlerEntry[] {
  return handlersFor(deps?.ingestion?.handlers);
}

/**
 * Route one drop or paste event's dispatcher params through the content
 * handlers: builds the `IngestCtx` from the action's deps and calls
 * `runIngest`. `opts` is `runIngest`'s, so an action accepting only some
 * content passes `handlers`; without them, {@link canvasHandlers}.
 */
export function ingestFromEvent(
  deps: ActionDeps,
  params: Readonly<Partial<IngestParams>> | undefined,
  opts?: RunIngestOptions,
): void {
  const items = params?.items;
  if (!items || items.length === 0) return;
  const ctx = ingestContext(deps, params?.world ?? null, items);
  if (!ctx) return;
  // Fire-and-forget: handler errors are caught inside runIngest, but a
  // malformed item (non-string mime via untyped JS) can still throw in
  // the matching path — keep the rejection out of the event loop.
  runIngest(items, ctx, opts?.handlers ? opts : { ...opts, handlers: canvasHandlers(deps) }).catch((err) => console.warn('weasel ingest:', err));
}

function ingestContext(
  deps: ActionDeps | undefined,
  point: IngestCtx['point'],
  items: readonly IngestItem[],
): IngestCtx | undefined {
  if (!deps) return;
  const ingestion = deps.ingestion;
  const insert = deps.insert;
  const scene = deps.scene;
  const operands = deps.operands;
  if (!ingestion || !insert || !scene || !operands) return;
  const applyOps = deps.applyOps;

  return {
    point,
    items,
    viewportWorldRect: () => ingestion.viewportWorldRect(),
    ...(ingestion.worldPerPx ? { worldPerPx: () => ingestion.worldPerPx!() } : {}),
    insert,
    applyOps: (ops, label) => {
      if (applyOps) return applyOps(ops, label ?? 'Ingest');
      return scene.applyBatch(ops, label ?? 'Ingest', defaultCommitAdapter(scene, operandMethods(operands)));
    },
    scene,
    operands,
    // Snapshot per ingest event — intentional. The dep's live getters are
    // fresh at dispatch time, and one consistent resolver per drop/paste
    // beats half a multi-file drop resolving through a swapped-in one.
    resolveSrc: ingestion.resolveSrc,
    svg: ingestion.svg,
    clipboard: ingestion.clipboard,
    ...(deps.snap ? { snap: deps.snap } : {}),
    deps,
  };
}

/** `Action.enabled` for an action that routes what an event carries through
 *  `handlers` (the registry's when omitted): refused when none could claim any
 *  of it. An invocation that carries nothing, a trigger, is taken. */
export function claimable(
  carried: { items: readonly CarriedItem[] } | undefined,
  handlers: readonly ContentHandlerEntry[],
  deps: ActionDeps | undefined,
  at: IngestCtx['point'] | undefined,
): true | ActionDisabledReason {
  if (!carried) return true;
  const { items } = carried;
  const materialized = items.some((item) => item.kind !== undefined)
    ? items.filter((item): item is IngestItem => item.kind !== undefined)
    : undefined;
  const ctx = materialized === undefined ? undefined : ingestContext(deps, at ?? null, materialized);
  return couldClaim(items, handlers, ctx) ? true : ActionDisabledReason.NotApplicable;
}

/** Ingest: places what a drop or a paste brings, through the canvas's content handlers. */
export const ingestAction = defineAction({
  id: 'ingest',
  label: 'Insert external content',
  defaultBinding: [
    { spec: { kind: 'drop', mods: ANY_MODS }, opts: { id: 'ingest.drop' } },
    { spec: { kind: 'paste', mods: ANY_MODS }, opts: { id: 'ingest.paste' } },
  ],
  requires: [...INGEST_REQUIRES, 'previewPaths'],
  invoker: {
    timing: 'immediate',
    run: (deps, params) => ingestFromEvent(deps, params),
  },
  // Asked by the dispatcher while an OS drag hovers: a ghost box per thing the drop would insert.
  preview: (deps, params) => previewIngest(deps, params, canvasHandlers(deps)),
  // No `eligible` rule: external-content arrival is mode-agnostic. The
  // listener-level editable-target guard already keeps text-editing pastes
  // away from the scene.
  enabled: (deps, at, carried) => claimable(carried, canvasHandlers(deps), deps, at),
});
