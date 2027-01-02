/** The tables a format's chart and sequence writers state what they carry in: one for every record of a `PlotData` and a `SequenceData`. */
import type { NodeStyle, SeqBox, SeqParticipant, SeqSection, SeqStep, SequenceData } from '@weasel-js/diagram';
import type {
  GanttEnd, GanttSection, GanttStart, GanttTask, GitCommand, JourneySection, JourneyTask, PacketField, PieSlice, PlotData, QuadrantAxis, QuadrantPoint,
  QuadrantPointStyle, RadarAxis, RadarCurve, SankeyLink, TimelinePeriod, TimelineSection, XyBandAxis, XyRangeAxis, XySeries, XyValueAxis,
} from '@weasel-js/plot';
import type { Coverage, CoverageByKind } from '@weasel-js/registry';
import type { PlotPage, SequencePage } from './document';

/** The records a chart holds in its lists and fields, less those told apart by `kind`. */
export interface PlotRecords {
  xyValueAxis: XyValueAxis;
  xySeries: XySeries;
  ganttSection: GanttSection;
  ganttTask: GanttTask;
  timelineSection: TimelineSection;
  timelinePeriod: TimelinePeriod;
  pieSlice: PieSlice;
  quadrantAxis: QuadrantAxis;
  quadrantPoint: QuadrantPoint;
  quadrantStyle: QuadrantPointStyle;
  journeySection: JourneySection;
  journeyTask: JourneyTask;
  sankeyLink: SankeyLink;
  packetField: PacketField;
  radarAxis: RadarAxis;
  radarCurve: RadarCurve;
}

/** What a format does with each field of a chart page, its chart, and the records in it. */
export interface PlotCoverage {
  page: Coverage<Omit<PlotPage, 'kind'>>;
  data: CoverageByKind<PlotData>;
  xAxis: CoverageByKind<XyBandAxis | XyRangeAxis>;
  ganttStart: CoverageByKind<GanttStart>;
  ganttEnd: CoverageByKind<GanttEnd>;
  gitCommand: CoverageByKind<GitCommand>;
  records: { readonly [K in keyof PlotRecords]: Coverage<PlotRecords[K]> };
}

/** What a format does with each field of a sequence page, its data, and the records in it. */
export interface SequenceCoverage {
  page: Coverage<Omit<SequencePage, 'kind'>>;
  data: Coverage<SequenceData>;
  participant: Coverage<SeqParticipant>;
  /** A table per kind of step, so that a new kind fails to typecheck. */
  steps: CoverageByKind<SeqStep>;
  section: Coverage<SeqSection>;
  box: Coverage<SeqBox>;
  boxColors: Coverage<Partial<NodeStyle>>;
  /** Run on the colors of a `region` fragment alone: {@link SequenceCoverage.steps} says what becomes of the others'. */
  regionColors: Coverage<Partial<NodeStyle>>;
}

