import './loupe.css';
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { StoryRoleContext } from '../../csf/argsContext';
import { ConfigWritesContext, useConfigWrites } from '../../csf/configWrites';
import type { FrameSetup } from '../../frame/FrameController';
import type { StoryGlobals, StoryLayout } from '../../protocol/messages';
import type { ClockHandle } from '@weasel-js/clock';
import { BorrowedClockContext, ClockContext } from '../../timeline/context';
import { GLOBALS_KEY } from '../globals';
import { StoryBody, type StoryBodyProps } from '../StoryBody';
import { useTrialGlobals } from '../StoryGlobalsContext';
import { TrialHost } from '../TrialHost';
import { resolveComparison, withArgs } from './conditions';
import { type LiveLenses, LiveLensesContext, type LiveRequest } from './liveLenses';
import { useCopyScroll } from './useCopyScroll';

/** Props for `LiveCopies`: what a trial renders its own content with, which every copy of it shares. */
export interface LiveCopiesProps {
  trialId: string | null;
  layout: StoryLayout;
  setup: FrameSetup;
  /** The trial's whole config, read for its `$globals` pins. */
  trialConfig: unknown;
  /** Globals the story sets for itself, which every copy keeps. */
  storyGlobals?: StoryGlobals;
  /** One copy's content, under the copy's globals and with the lens's args to write over the trial's config. */
  children: (globals: StoryGlobals, args: Readonly<Record<string, unknown>>) => ReactNode;
}

/** Props for `StoryCopy`. */
export interface StoryCopyProps {
  /** The story's own body props; a copy replaces `config`, `setConfig` and `globals`. A copy's render throw stays in
   *  its own boundary, so it takes no `onError`: a caller watching the trial must not read it as the trial's. */
  body: Omit<StoryBodyProps, 'globals' | 'onError'>;
  /** The trial's clock; a copy reads it and never drives it. */
  clock: ClockHandle | null;
  globals: StoryGlobals;
  args: Readonly<Record<string, unknown>>;
}

/** A story trial's copy: its body under the copy's globals, with the lens's args written over its config. */
export function StoryCopy({ body, clock, globals, args }: StoryCopyProps) {
  const { config, setConfig: write } = useCopyConfig(body.config, body.setConfig, args);
  // Counted for the copy itself: the writes it drops never reach the trial's count.
  const { setConfig, writes } = useConfigWrites(write);
  // After the body, so an `onError` a caller slipped past the type is not the one the copy reports to.
  return (
    <StoryRoleContext.Provider value="copy">
      <ClockContext.Provider value={clock}>
        <BorrowedClockContext.Provider value={clock}>
          <ConfigWritesContext.Provider value={writes}>
            <StoryBody {...body} config={config} setConfig={setConfig} globals={globals} onError={ignoreError} />
          </ConfigWritesContext.Provider>
        </BorrowedClockContext.Provider>
      </ClockContext.Provider>
    </StoryRoleContext.Provider>
  );
}

/** Where a copy's render throw goes: nowhere past its boundary, which shows it. */
const ignoreError = (): void => {};

/** Whether a write to `path` would land on, inside or over the arg at `arg`. The empty path is the whole config. */
const covers = (arg: string, path: string) =>
  path === arg || path === '' || arg === '' || path.startsWith(`${arg}.`) || arg.startsWith(`${path}.`);

const px = (n: number) => `${n}px`;

/** Where the copy sits in its slot: the host's own size, scaled on each axis by the factor about the hit point, which
 *  lands on the slot's center. Set as custom properties, which the stylesheet reads. */
function placement(request: LiveRequest): CSSProperties {
  const { hit, factor, size } = request;
  return {
    ['--fg-lens-copy-w' as string]: px(hit.width),
    ['--fg-lens-copy-h' as string]: px(hit.height),
    ['--fg-lens-copy-x' as string]: px(size.width / 2 - hit.local.x * factor.x),
    ['--fg-lens-copy-y' as string]: px(size.height / 2 - hit.local.y * factor.y),
    ['--fg-lens-copy-fx' as string]: String(factor.x),
    ['--fg-lens-copy-fy' as string]: String(factor.y),
  } as CSSProperties;
}


/** A key that changes with the factor a copy is drawn at, on either axis. */
const factorKey = ({ factor }: LiveRequest) => `${factor.x}:${factor.y}`;

/** Runs `sync` after every commit of the copy's content, which mounts a render after the copy's host does. */
function AfterCommit({ sync }: { sync: () => void }) {
  useLayoutEffect(sync);
  return null;
}

/** The globals a lens's copy renders under: the comparison resolved over the trial's own, pins included. */
function useCopyGlobals(request: LiveRequest, trialConfig: unknown, storyGlobals?: StoryGlobals): StoryGlobals {
  const own = useTrialGlobals((trialConfig as Record<string, unknown> | null | undefined)?.[GLOBALS_KEY], storyGlobals);
  const { compare, ctx } = request;
  return useMemo<StoryGlobals>(() => resolveComparison(compare, own, ctx).globals, [own, compare, ctx]);
}

/**
 * A copy's config and its writer: the trial's config with each of `args` written at its path, and a `setConfig`
 * that drops a write to any of them, since the comparison owns those, and passes every other write to the trial.
 */
export function useCopyConfig(
  trialConfig: unknown,
  trialSetConfig: (path: string, value: unknown) => void,
  args: Readonly<Record<string, unknown>>,
): { config: unknown; setConfig: (path: string, value: unknown) => void } {
  const config = useMemo(() => withArgs(trialConfig, args), [args, trialConfig]);
  // Keyed by the paths alone, so a comparison re-resolved to the same args keeps the story's `setConfig` stable.
  const argPaths = Object.keys(args).join('\n');
  const setConfig = useCallback(
    (path: string, value: unknown) => {
      const owned = argPaths === '' ? [] : argPaths.split('\n');
      if (!owned.some((arg) => covers(arg, path))) trialSetConfig(path, value);
    },
    [argPaths, trialSetConfig],
  );
  return { config, setConfig };
}

/** Portals a copy into its lens's slot, placed and scaled about the reticle's point. */
function LensPortal({ request, children }: { request: LiveRequest; children: ReactNode }) {
  return createPortal(
    <div className="fg-lens-copy" style={placement(request)}>
      {children}
    </div>,
    request.slot,
  );
}

const copyId = (trialId: string, request: LiveRequest) => `${trialId}~lens-${request.lensId}`;

/** The Live requests standing over `trialId`, re-read as they change. */
function useRequests(lenses: LiveLenses, trialId: string): readonly LiveRequest[] {
  const forTrial = useCallback(() => lenses.forTrial(trialId), [lenses, trialId]);
  return useSyncExternalStore(lenses.subscribe, forTrial);
}

function LensCopy({ request, trialId, layout, setup, trialConfig, storyGlobals, children }: LiveCopiesProps & { request: LiveRequest; trialId: string }) {
  const globals = useCopyGlobals(request, trialConfig, storyGlobals);
  const id = copyId(trialId, request);
  const copy = useMemo(() => ({ id, globals }), [id, globals]);

  const sync = useCopyScroll(request.hit.host, request.slot);

  return (
    <LensPortal request={request}>
      {/* Remounted on a new factor: no observer sees a transform change, and a canvas inside sizes its backing
          store for the magnification it mounted under. */}
      <TrialHost key={factorKey(request)} layout={layout} setup={setup} config={trialConfig} copy={copy} {...(storyGlobals ? { storyGlobals } : {})}>
        {(g) => (
          <>
            {children(g, request.args)}
            <AfterCommit sync={sync} />
          </>
        )}
      </TrialHost>
    </LensPortal>
  );
}

function Copies({ lenses, trialId, ...props }: LiveCopiesProps & { lenses: LiveLenses; trialId: string }) {
  const requests = useRequests(lenses, trialId);
  return requests.map((request) => (
    <LensCopy key={request.lensId} request={request} trialId={trialId} {...props} />
  ));
}

/**
 * The trial's copies for the Live lenses over it: each a second render of its content, portaled into its lens, under
 * the lens's globals and args, following its scroll.
 */
export function LiveCopies(props: LiveCopiesProps) {
  const lenses = useContext(LiveLensesContext);
  const { trialId } = props;
  return lenses && trialId ? <Copies {...props} lenses={lenses} trialId={trialId} /> : null;
}

/**
 * What a lens's copy of an isolated story renders: its host id, the globals and args it renders under, the trial's
 * host, whose scroll it follows, and the factor the lens shows it at.
 */
export interface LensFrameCopy {
  id: string;
  main: HTMLElement;
  globals: StoryGlobals;
  args: Readonly<Record<string, unknown>>;
  /** Slot px each host px is drawn at, on each axis. */
  factor: { x: number; y: number };
}

/** Props for `LiveFrameCopies`. */
export interface LiveFrameCopiesProps {
  trialId: string | null;
  /** The trial's whole config, read for its `$globals` pins. */
  trialConfig: unknown;
  storyGlobals?: StoryGlobals | undefined;
  /** The trial's frame view in copy mode. */
  children: (copy: LensFrameCopy) => ReactNode;
}

function FrameLensCopy({ request, trialId, trialConfig, storyGlobals, children }: Omit<LiveFrameCopiesProps, 'trialId'> & { request: LiveRequest; trialId: string }) {
  const globals = useCopyGlobals(request, trialConfig, storyGlobals);
  const id = copyId(trialId, request);
  const { args } = request;
  const { x: fx, y: fy } = request.factor;
  const main = request.hit.host;
  // Keyed by the factor's numbers: a request reposted for a moved reticle carries an equal factor in a new object.
  const copy = useMemo(() => ({ id, main, globals, args, factor: { x: fx, y: fy } }), [id, main, globals, args, fx, fy]);
  return <LensPortal request={request}>{children(copy)}</LensPortal>;
}

function FrameCopies({ lenses, trialId, ...props }: Omit<LiveFrameCopiesProps, 'trialId'> & { lenses: LiveLenses; trialId: string }) {
  const requests = useRequests(lenses, trialId);
  return requests.map((request) => <FrameLensCopy key={request.lensId} request={request} trialId={trialId} {...props} />);
}

/**
 * The copies an isolated trial owes the Live lenses over it: each a frame of its own, portaled into its lens, under
 * the lens's globals and args, following its scroll. The trial's frame view renders itself as each copy, through
 * `children`.
 */
export function LiveFrameCopies(props: LiveFrameCopiesProps) {
  const lenses = useContext(LiveLensesContext);
  const { trialId } = props;
  return lenses && trialId ? <FrameCopies {...props} lenses={lenses} trialId={trialId} /> : null;
}
