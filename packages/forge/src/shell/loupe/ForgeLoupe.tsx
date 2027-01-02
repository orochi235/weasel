import './loupe.css';
import { useLatest } from '@weasel-js/react';
import { useLabContext } from '@weasel-js/labkit';
import {
  createLensScene,
  LensActions,
  type LensDescribeContext,
  LensOverlay,
  type LensSources,
  lensClient,
  lensesOf,
  settingsOf,
  useFrameSchedule,
  useLabBody,
  useLensApi,
  useLensFocus,
  useLensRemeasure,
} from '@weasel-js/labkit/loupe';
import { KeymapHint } from '@weasel-js/ui/components/KeymapHint';
import { useCallback, useContext, useMemo, useReducer, useState, useSyncExternalStore } from 'react';
import type { StoryGlobals } from '../../protocol/messages';
import type { GlobalDeclarations } from '../globals';
import { StoryGlobalsContext } from '../StoryGlobalsContext';
import { CompareMenu, type CompareMenuRequest, compareChoices, showsPixels } from './CompareMenu';
import { describeLens, type ForgeComparison, type LabConditions, resolveComparison, resolveContextOf } from './conditions';
import { LoupeTrialsContext } from './captureContext';
import { LiveLensesContext } from './liveLenses';
import { createLiveSource } from './liveSource';
import { renderReadouts } from './readouts';
import { trialAt } from './trialAt';
import { usePixelsSource } from './usePixelsSource';

/** Props for `ForgeLoupe`. */
export interface ForgeLoupeProps {
  declarations: GlobalDeclarations;
  /** The global holding the color mode, which opposite mode flips. */
  modeGlobal: string;
}

const NO_GLOBALS: ReadonlyMap<string, StoryGlobals> = new Map();
const noGlobals = () => NO_GLOBALS;
const unheard = () => () => {};

const OPPOSITE: ForgeComparison = { kind: 'opposite-mode' };

/**
 * The workshop's lenses: the lens canvas over the lab, its actions in the Loupe keymap, the hint for that keymap, a
 * Live source rendering a second copy of whichever story sits under each reticle, and a Pixels source showing a real
 * capture of it. Lenses last as long as the workshop does and are never stored.
 */
export function ForgeLoupe({ declarations, modeGlobal }: ForgeLoupeProps) {
  const lenses = useContext(LiveLensesContext);
  const labValues = useContext(StoryGlobalsContext);
  const published = useContext(LoupeTrialsContext);
  const storyGlobals = useSyncExternalStore(published?.subscribe ?? unheard, published?.storyGlobals ?? noGlobals);
  const { mode, trials, instruments } = useLabContext();
  const [scene] = useState(createLensScene<ForgeComparison>);
  const { body, bodyRef, frameRef, pointer, attachMarker } = useLabBody();
  const { focus, onFocusLens } = useLensFocus();
  const conditions = useLatest<LabConditions>({ labValues, mode, declarations, modeGlobal });
  // A comparison chosen over one story applies to another only where that story's schema takes its args.
  const schemaOf = useLatest((trialId: string | undefined) => {
    const name = trials.find((t) => t.id === trialId)?.instrumentName;
    return instruments.find((i) => i.name === name)?.config ?? null;
  });
  const onFrame = useFrameSchedule(bodyRef);
  const [live] = useState(() =>
    lenses
      ? createLiveSource(
          lenses,
          resolveComparison,
          (trialId) => ({
            base: conditions.current.labValues,
            ctx: resolveContextOf(conditions.current),
            schema: schemaOf.current(trialId),
          }),
          onFrame,
        )
      : null,
  );
  const pixels = usePixelsSource(conditions, schemaOf);
  const sources = useMemo<LensSources<ForgeComparison>>(
    () => ({ ...(live ? { live } : {}), ...(pixels ? { pixels } : {}) }),
    [live, pixels],
  );
  const remeasured = useMemo(() => [live, pixels].filter((s) => s !== null), [live, pixels]);
  const sourcesRef = useLatest(sources);
  const [menu, setMenu] = useState<CompareMenuRequest | null>(null);
  // The menu offers the args of the story under the lens's reticle, as it is when the menu opens.
  const compare = useLatest((lensId: string) => {
    const at = lensClient(scene, lensId, frameRef.current);
    if (!at) return;
    const trialId = trialAt(at.reticle)?.trialId;
    const schema = schemaOf.current(trialId);
    const pixels = showsPixels(settingsOf(scene, lensId), sourcesRef.current, { lensId, reticle: at.reticle });
    const choices = compareChoices(declarations, schema, trialId ? storyGlobals.get(trialId) : undefined);
    setMenu((last) => ({ seq: (last?.seq ?? 0) + 1, client: at.body, lensId, pixels, choices }));
  });
  const api = useLensApi(scene, { body: bodyRef, frame: frameRef, pointer, focus, sources: sourcesRef, compare, readouts: true });
  // Named against the trial under the reticle, whose pins the lens renders under.
  const describe = useCallback(
    (c: ForgeComparison, at: LensDescribeContext) => {
      const trialId = trialAt(at.reticle)?.trialId;
      const config = trials.find((t) => t.id === trialId)?.config;
      const story = { config, storyGlobals: trialId ? storyGlobals.get(trialId) : undefined, schema: schemaOf.current(trialId) };
      return describeLens(c, { labValues, mode, declarations, modeGlobal }, story, at.source === 'pixels');
    },
    [declarations, labValues, mode, modeGlobal, trials, storyGlobals, schemaOf],
  );
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  // A Follow reticle moves through the scene's overrides, which bump no version; the lenses re-read it on a render.
  useSyncExternalStore(scene.overrides.subscribe, scene.overrides.getGeneration);
  const visible = useSyncExternalStore(scene.subscribe, () => lensesOf(scene).length > 0, () => false);
  useLensRemeasure(remeasured, body, rerender, labValues, visible);

  const opposite = useCallback(() => OPPOSITE, []);

  return (
    <>
      <span hidden ref={attachMarker} />
      <LensOverlay scene={scene} sources={sources} describe={describe} renderReadouts={renderReadouts} onFocusLens={onFocusLens} />
      <LensActions api={api} bodyRef={bodyRef} opposite={opposite} />
      <CompareMenu api={api} request={menu} />
      <KeymapHint className="fg-loupe-hint" />
    </>
  );
}
