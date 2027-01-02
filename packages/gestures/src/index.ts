// Barrel for @weasel-js/gestures.
//
// Source is split into three subtrees:
//   - `grammar/`    — abstract logic (taxonomy, modifiers, route grammars,
//     modifier-key reflection). No event/UI types.
//   - `ui/`         — UI-flavored types: GestureSpec union, normalized
//     InputEvent, the pure matcher, RoutePhase.
//   - `recognizer/` — raw pointer input turned into the gestures above.

// ─── grammar ──────────────────────────────────────────────────────────────

// Gesture taxonomy
export {
  GESTURE_DESCRIPTORS,
  getGestureDescriptor,
  isKnownGestureName,
} from './grammar/gestures';
export type {
  GestureName,
  GestureDescriptor,
  GestureArgSpec,
  ClaimableGesture,
} from './grammar/gestures';

// Route grammar (v3)
export {
  parseRoute,
  formatRoute,
  formatPhaseAtom,
  RESERVED_SIGILS,
  ACTIVE_SIGILS,
  RESERVED_ID_PREFIXES,
  RESERVED_ID_NAMES,
  VALID_MOD_NAMES,
  MOD_NAME_SET,
  reservedIdProblem,
  channelIdProblem,
} from './grammar/routeGrammar';
export type {
  ParsedRoute,
  ParsedModifiers,
  ModifierKey,
  ModRequirement,
  PhaseAtom,
  ChannelRef,
} from './grammar/routeGrammar';

export { decodeMimeList, encodeMimeList } from './grammar/routeEscape';
export { modifierOfKey } from './grammar/modifierNames';
export { collapseShiftPairs } from './grammar/collapseShiftPairs';

// Key-route grammar
export { eventKeyName, parseKeyRoute, formatKeyRoute, foldKeyRoute, keyRouteName, keyRouteToSpec } from './grammar/keyRouteGrammar';
export type { ParsedKeyRoute, OptionalMod } from './grammar/keyRouteGrammar';

// Route → GestureSpec
export { routeToSpec } from './grammar/routeToSpec';
export { heldModifiersOf, inputRouteOf } from './grammar/inputRoute';
export { routeGestureForSpecKind, specKindForRouteGesture } from './grammar/specKinds';

// Plain-English route descriptions
export { describeRoute, describeRouteParts, ROUTE_TERMS, ROUTE_FIELD_DEFINITIONS } from './grammar/describeRoute';
export type { DescribeRouteOptions, RouteDescriptionPart, RouteTermLabel, RouteFieldName } from './grammar/describeRoute';

// Modifier-key reflection helpers
export { canonicalModifiers } from './grammar/canonicalModifiers';

// ─── ui ───────────────────────────────────────────────────────────────────

// Phase + InputEvent
export type { RoutePhase } from './ui/phase';
export type {
  InputEvent,
  EventModifiers,
  BodyTarget,
  BodyKind,
  BodyClassification,
  DoubleClickBody,
  KeyEvent,
  KeyHeldEvent,
  WheelEvent,
  PinchEvent,
  PointerSampleStylus,
  PointerIdentity,
  PointerButton,
  PointerDownEvent,
  PointerMoveEvent,
  HoverEvent, HoverWhere,
  PointerUpEvent,
  PointerCancelEvent,
  ClickEvent,
  DoubleClickEvent,
  ContextMenuEvent,
  LongPressEvent,
  MultiTouchEvent,
  MultiTouchTapEvent,
  DropEvent,
  CarryEvent,
  PasteEvent,
} from './ui/inputEvent';
export type { CarriedItem, IngestItem, PendingIngestItem } from './ui/ingestItem';
export { stylusOf } from './ui/stylus';

// GestureSpec union + sub-types + ModSpec + TargetSpec + PhaseSpec
export type {
  GestureSpec,
  KeySpec, KeyHeldSpec, WheelSpec, PinchSpec, ClickSpec, DoubleClickSpec, DragSpec,
  PointerDownSpec, HoverSpec, LongPressSpec,
  MultiTouchSpec, ContextMenuSpec, MultiTouchTapSpec,
  DropSpec, CarrySpec, PasteSpec,
  ModSpec, TargetSpec, TargetPredicate, PhaseSpec,
} from './ui/spec';
export { ANY_MODS, hitPredicate, bodyPredicate } from './ui/spec';

// Pure matcher functions
export type { KeyRequirement, KeyRequirements } from './ui/match';
export { matchSpec, matchModifiers, matchKeystrokeModifiers, modRequirements, matchKey, matchKeyEvent, matchTarget, matchPhase, parseTargetSpec, chordCodesFor } from './ui/match';
export { CHORD_MODIFIERS, chordKey, codeLetter, foldKey } from './ui/keyLetter';
export { typedWithAltGraph } from './ui/altGraph';
export type { AltGraphPress } from './ui/altGraph';
export { fieldChord } from './ui/fieldChord';
export type { ChordSource } from './ui/keyLetter';
export { ingestTypesMeet, mimeEssence, mimeMatchesGlob, matchIngestTypes, UNKNOWN_MIME } from './ui/ingestTypes';
export type { PhaseContext, TargetSpecForm } from './ui/match';
export { isApplePlatform, isContextPress, modHeld, modKey } from './ui/platform';
export { historyKey } from './ui/historyKey';

// Shortcut legends: how a keyboard prints a binding's keys, per platform
export { keyLegendsFromMods, keyLegendFromKey, detectPlatform, MODIFIER_LABELS } from './ui/keyLegendsFromMods';
export type {
  KeyLegend, LogicalModSpec, Platform, LegendStyle, KeyLegendOptions, KeyLabels,
} from './ui/keyLegendsFromMods';
export { keyLegendsFromShortcut } from './ui/keyLegendsFromShortcut';
export { keyLegendFromCode } from './ui/keyLegendFromCode';
export { codesTyping, keysTypedBy } from './ui/codeKeys';
export type { TypedKey } from './ui/codeKeys';
export { isLayoutKey, usKeycapOf, usKeyNameOf, usLayoutCharsOf } from './ui/usLayout';
export { formatShortcut, formatShortcutParts, SHORTCUT_LEADER_SEPARATOR } from './ui/formatShortcut';
export { bindingSpec, held, key, keySpecRoute, unbound } from './ui/keySugar';
export type { BindingOverrideInput } from './ui/keySugar';
export type { ShortcutInput, FormatShortcutOptions, ShortcutLeaderStep, ShortcutParts } from './ui/formatShortcut';
export { ghostCopy } from './ui/ghostCopy';
export { clientToElement, elementMapOf, type ElementMap } from './ui/elementMap';
export { clientScaleOf, shownLayoutOf } from './ui/clientScale';
export { composedParentOf, documentOf, isElement, isNode } from './ui/domNode';
export { containsComposed, flatParentOf, flatParentSeenFrom } from './ui/composedTree';
export { inModalOver } from './ui/modal';
export { IDENTITY_LINEAR, accumulatedTransformOf, composeLinear, elementTransformOf } from './ui/elementTransform';
export type { LinearMap } from './ui/elementTransform';
export type { ShownElement, ShownLayout } from './ui/clientScale';
export { fixedSeat, fixedSeatIn, nearestPortalHost, subscribePortalHosts } from './ui/fixedSeat';
export { showInTopLayer, topLayerFrameStyle, topLayerSeatIn } from './ui/topLayer';
export type { FixedSeat } from './ui/fixedSeat';

// Binding precedence
export { specificity } from './ui/specificity';

// Click-vs-drag travel
export { DRAG_THRESHOLD_PX, pastDragThreshold } from './ui/dragThreshold';
export {
  DOUBLE_CLICK_MAX_MS, DOUBLE_CLICK_MAX_PX, LONG_PRESS_MS, TAP_THRESHOLD_PX,
} from './recognizer/thresholds';

// ─── recognizer ───────────────────────────────────────────────────────────

// Pointer samples in, InputEvents out. No DOM: the host supplies the clock.
export { createPointerRecognizer } from './recognizer/pointerRecognizer';
export type {
  PointerRecognizer, PointerRecognizerOptions, RecognizerObserver, RecognizerSink,
} from './recognizer/pointerRecognizer';
export { pointerDownEvent } from './recognizer/samples';
export type { PointerSample, PressSample } from './recognizer/samples';
export { canLongPress } from './recognizer/longPressHold';
export type { HeldPress, RecognizerClock } from './recognizer/longPressHold';
export { createLongPressStore } from './longPress/pressState';
export type { LongPressState, LongPressStore, PendingLongPress } from './longPress/pressState';
export {
  PRESS_RING_DELAY_MS, PRESS_RING_RADIUS, PRESS_RING_WIDTH, pressRingAt, pressRingWaitAt, ringArcPoints,
} from './longPress/pressRing';
export type { PressRing, PressRingOptions } from './longPress/pressRing';
export type { ClickMemory, ClickObserver, ReleaseOutcome } from './recognizer/click';
export { multiTouchGeometry, type MultiTouchGeometry, type Point } from './recognizer/multiTouch';
export { clickEvents, longPressEvents } from './recognizer/pressFacts';
export type { PressFacts, ReleaseFacts } from './recognizer/pressFacts';
export { CONTROL_SELECTOR, isInControlWithin } from './ui/controlTarget';
export { focusedElementOf, pressedElementOf } from './ui/eventElement';
export { instanceRootOf, ownClosest, ownMatches } from './ui/ownElements';
export { isPrimaryPress, pressButtonOf } from './ui/pressButton';
export { heldPointers, type HeldPointers } from './ui/heldPointers';
export { onPointerEnd } from './ui/pointerEnd';
export { isMissedRelease, reportsButtons } from './ui/missedRelease';
export { MENU_AFTER_RELEASE_MS, menuIsOf, menuPointerOf, nativeMenus } from './ui/nativeMenus';
export type { ClientPoint, NativeMenus } from './ui/nativeMenus';
export { activatesFocusedControl, focusedControlOwnsKey, isEditableTarget, keyOwner, menuOwnsKeys, textOwnsChord } from './ui/keyOwner';
export type { KeyOwnershipPress } from './ui/keyOwner';

export { eventTaken, takeEvent } from './ui/eventTaken';

export { markReplayedInput, replayedInputSurface } from './ui/replayedInput';
