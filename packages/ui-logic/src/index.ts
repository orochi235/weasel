/**
 * @weasel-js/ui-logic — headless components: the measure/draw contract, the disabled and read-only hold rule,
 * control size, cuts, and the focus scope a DOM component and a canvas-drawn widget share. What a key or a pointer does to a control is `@weasel-js/ui-input`.
 *
 * @packageDocumentation
 */
export type { FocusScope, FocusScopeOptions } from './focus';
export { UNBOUNDED, collapseLabelWhitespace, exactly, fixedWidth, envPx, envNumber, envFontWeight, envFamily, centeredBaseline, offsetRect, mirrorRect } from './measure';
export type { Constraints, FontSpec, InlineDirection, TextExtent, MeasureEnv, Measured, HeadlessComponent } from './measure';
export { controlSizeBelow, resolveControlSize } from './controlSize';
export type { ControlSize } from './controlSize';
export { buttonParts, buttonMetrics, measureButton, BUTTON_SPINNER_SIZE } from './button';
export type { ButtonFace, ButtonPart, ButtonMetrics, ButtonLayout, ButtonSize, FontWeightStep, LabelRun } from './button';
export { listMode, LIST_ROLES, ROW_GAP, rowListMetrics, measureRowList, rowAtY, rowListAlong, rowSpansOf } from './rowList';
export type {
  ListMode, ListModeInput, RowFace, RowListFace, RowListCutsFace, RowListMetrics, RowBox, RowListLayout,
} from './rowList';
export { CUT_GRIP_SIZE, CUT_SPINNER_SIZE, CUT_MIN_EXTENT, cutPartMetrics } from './rowListParts';
export type { CutPartMetrics, CutBarBox, GroupHeadBox, RowListHeadFace } from './rowListParts';
export { LIST_END, cutPlacesIn, groupsOf, cutRangeIn, withCutMoved, withCut, withoutCut, gapAt } from './cuts';
export type { CutRules, CutPlace, CutGroup, CutRange, RowSpan } from './cuts';
export { canDragCut, cutWall, sameCuts, startCutDrag } from './cutDrag';
export type { CutDrag, CutDragHost, CutPreview } from './cutDrag';
export { NO_CUT_KEYS, cutKeysFor } from './cutKeys';
export type { CutKeyState } from './cutKeys';
export {
  MENU_MIN_WIDTH, MENU_BORDER_WIDTH, MENU_ICON_SIZE, MENU_CARET_SIZE, MENU_DEPTH_STEP, menuPanelMetrics, menuRowSpans, menuRowAtY, measureMenuPanel,
} from './menuPanel';
export type { MenuPanelMetrics, MenuRowFace, MenuPanelFace, MenuRowBox, MenuPanelLayout } from './menuPanel';
export { NO_HOLD, nestHold, controlAccess } from './hold';
export type { Hold, ControlAccess } from './hold';
