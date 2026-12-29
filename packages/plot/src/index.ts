/**
 * `@weasel-js/plot` — charts on weasel's scene graph. The lower layer is
 * axes and marks over `@weasel-js/scale`, each mark keeping the datum it draws; the upper is
 * chart specs (`PlotData`) that `plotSpecs` compiles to one root node holding
 * the spec and its marks under it, edited by dragging the marks.
 *
 * @packageDocumentation
 */

export type {
  MarkKind, PlotBox, PlotDatum, PlotMark, PlotMarkData, PlotMarkTrait, PlotPoint, SolidFill, SolidStroke,
} from './marks/types';
export { barMark, spanMark, pointMark, type BarMarkOptions, type SpanMarkOptions, type PointMarkOptions } from './marks/boxes';
export {
  lineMark, ruleMark, areaMark, arcMark, ribbonMark,
  type LineMarkOptions, type RuleMarkOptions, type AreaMarkOptions, type ArcMarkOptions, type RibbonMarkOptions,
} from './marks/paths';
export { textMark, type TextMarkOptions } from './marks/text';
export { axisMarks, axisRoom, axisTicks, type AxisOptions, type AxisSide, type AxisTick } from './axes';

export { PLOT_FONT, PLOT_THEME, plotThemeFrom, seriesColor, type PlotFont, type PlotTheme } from './theme';
export { textMeasure, type PlotMeasure } from './measure';

export { compilePlot, type PlotCompiler, type PlotData, type PlotKind } from './plotData';
export type { PlotHold } from './hold';
export type { XyBandAxis, XyChartData, XyRangeAxis, XySeries, XyValueAxis } from './xychart/types';
export { compileXyChart, xyLength, xyScales, xyValueDomain, type XyLayout, type XyScales } from './xychart/compile';
export { setXyValue, xyRows, xyValueAt } from './xychart/edit';
export type { GanttData, GanttEnd, GanttSection, GanttStart, GanttTag, GanttTask, GanttUnit } from './gantt/types';
export { compileGantt, type GanttLayout } from './gantt/compile';
export { scheduleGantt, type GanttSchedule, type GanttSpan } from './gantt/schedule';
export { GANTT_DATE_FORMAT, formatGanttDate, parseGanttDate } from './gantt/dates';
export { setGanttStartDay, setGanttEndDay, setGanttSectionName, setGanttTaskName } from './gantt/edit';
export type { TimelineData, TimelinePeriod, TimelineSection } from './timeline/types';
export { compileTimeline, type TimelineLayout } from './timeline/compile';
export {
  moveTimelinePeriod, setTimelineEvent, setTimelinePeriodLabel, setTimelineSectionName,
} from './timeline/edit';
export type { PieData, PieSlice } from './pie/types';
export { compilePie, type PieLayout } from './pie/compile';
export { setPieLabel, setPieValue } from './pie/edit';
export type { QuadrantAxis, QuadrantData, QuadrantPoint, QuadrantPointStyle } from './quadrant/types';
export { compileQuadrant, type QuadrantLayout } from './quadrant/compile';
export { setQuadrantAxisLabel, setQuadrantLabel, setQuadrantPointAt, setQuadrantPointName } from './quadrant/edit';
export type { JourneyData, JourneySection, JourneyTask } from './journey/types';
export { compileJourney, type JourneyLayout } from './journey/compile';
export { setJourneyScore, setJourneySectionName, setJourneyTaskName } from './journey/edit';
export type { GitCommand, GitCommitType, GitGraphData } from './gitgraph/types';
export { compileGitGraph, type GitGraphLayout } from './gitgraph/compile';
export { replayGitGraph, type GitBranch, type GitCommit, type GitHistory } from './gitgraph/replay';
export { setGitTag } from './gitgraph/edit';
export type { SankeyData, SankeyLink } from './sankey/types';
export { compileSankey } from './sankey/compile';
export { sankeyLayout, type SankeyLayout, type SankeyNodeBox, type SankeyRibbon } from './sankey/layout';
export { renameSankeyNode, setSankeyValue } from './sankey/edit';
export type { PacketData, PacketField } from './packet/types';
export { compilePacket, type PacketLayout, type PacketPiece } from './packet/compile';
export { setPacketLabel } from './packet/edit';
export type { RadarAxis, RadarCurve, RadarData } from './radar/types';
export { compileRadar, type RadarLayout } from './radar/compile';
export { setRadarAxisLabel, setRadarCurveLabel, setRadarValue } from './radar/edit';
export { CHART_PAD, chartTitle, withTitle } from './chartTitle';

export {
  markSpecs, plotMarkId, plotMarkKeyOf, plotMarkOf, plotMarkOps, plotRootContaining, plotRootOf, plotRootsIn, plotSpecs, replacePlotData,
  type PlotRootData, type PlotRootTrait, type PlotSceneData, type PlotSpec, type PlotSpecsOptions, type ReplacePlotOptions,
} from './plotScene';

export { PLOT_AGGREGATE_BELOW_PX, plotShape, plotSummarizes, registerPlotShape, type PlotShapeOptions, type RegisterPlotShapeOptions } from './plotShape';
export { binXySeries, type XyBins, type XyReach } from './xychart/bins';
export { handlesOf, plotEditorOf, type PlotEditor, type PlotHandle, type PlotRemoval } from './editing/editors';
export { commitPlotDelete, plotDeletes } from './editing/deleteMarks';
export { foldPlotText, isPlotText, plotTextDatumOf, usePlotTextEdit } from './editing/textEdit';
export {
  PLOT_HANDLE_AFFORDANCE_KIND, PLOT_HANDLE_LAYER_ID, createPlotFrame, createPlotHandleLayer, plotHandles, plotHandleScratchOf,
  plotOrigin, type PlotFrame, type PlotHandleScratch,
} from './editing/handleLayer';
export { EDIT_PLOT_VALUE_ACTION_ID, commitPlotToScene, createPlotDragAction, type PlotDragOptions, type PlotEdit } from './editing/dragAction';
export { EDIT_PLOT_TEXT_AT_ACTION_ID, GRAB_PLOT_HANDLE_ACTION_ID, createPlotEditingContribution } from './editing/createPlotEditingContribution';
export { plotResizeFollower } from './editing/resizeFollower';
export { createPlotScene, PlotView, type CreatePlotSceneOptions, type PlotScene, type PlotViewProps, type PlotViewSource } from './PlotView';

export type {
  PlotColumn, PlotField, PlotSchema, PlotScope, PlotTable, PlotValue, PlotValueType,
} from './editing/schemaTypes';
export { plotSchemaOf, plotTablesIn } from './editing/schemas';
export {
  insertXyRow, insertXySeries, moveXyRow, moveXySeries, removeXyRow, removeXySeries, setXyAxisTitle, setXyCategory, setXyOrientation,
  setXyRangeBound, setXySeriesKind, setXySeriesName, setXyValueBound, setXyXKind,
} from './xychart/structure';
export {
  insertGanttSection, insertGanttTask, moveGanttSection, moveGanttTaskToSection, removeGanttSection, removeGanttTask, reorderGanttTask,
  setGanttDateFormat, setGanttExcludes, setGanttSetting, setGanttTaskEnd, setGanttTaskId, setGanttTaskStart, setGanttTaskTags,
} from './gantt/structure';
export { formatGanttEnd, formatGanttStart, parseGanttEnd, parseGanttStart } from './gantt/text';
export {
  insertTimelineEvent, insertTimelinePeriod, insertTimelineSection, moveTimelineEvent, moveTimelineSection, removeTimelineEvent,
  removeTimelinePeriod, removeTimelineSection, reorderTimelinePeriod, timelineFlatIndex,
} from './timeline/structure';
export { insertPieSlice, movePieSlice, removePieSlice, setPieShowData } from './pie/structure';
export {
  insertQuadrantClass, insertQuadrantPoint, moveQuadrantClass, moveQuadrantPoint, quadrantClassEntries, quadrantClassNames,
  quadrantClassesOf, removeQuadrantClass, removeQuadrantPoint, renameQuadrantClass, setQuadrantClassStyle, setQuadrantPointClass, setQuadrantPointStyle,
} from './quadrant/structure';
export {
  insertJourneySection, insertJourneyTask, moveJourneySection, moveJourneyTask, removeJourneySection, removeJourneyTask, setJourneyActors,
} from './journey/structure';
export {
  GIT_COMMAND_FIELDS, GIT_COMMAND_KINDS, gitBranchNames, insertGitCommand, moveGitCommand, removeGitCommand, setGitCommand,
  setGitCommandField, setGitCommandKind, setGitMainBranch, setGitOrientation, type GitCommandField,
} from './gitgraph/structure';
export { insertSankeyLink, moveSankeyLink, removeSankeyLink, removeSankeyNode, setSankeyEnd } from './sankey/structure';
export {
  insertPacketField, movePacketField, removePacketField, setPacketBits, setPacketBitsPerRow, setPacketRelative, setPacketStart,
} from './packet/structure';
export {
  insertRadarAxis, insertRadarCurve, moveRadarAxis, moveRadarCurve, removeRadarAxis, removeRadarCurve, setRadarAxisId, setRadarCurveId,
  setRadarOption,
} from './radar/structure';
export { plotResizable } from './resizable';
