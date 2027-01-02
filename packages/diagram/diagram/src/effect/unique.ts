/** The declarations a pipeline is drawn from: the first of each id. */
import type { EffectCluster, EffectPipeline, EffectStage } from './types';

/** Stages with the repeats dropped, first one kept. `diagramScene` throws on
 *  a repeated id, so a look builds its nodes from these. */
export function uniqueStages(pipeline: EffectPipeline): EffectStage[] {
  const seen = new Set<string>();
  return pipeline.stages.filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)));
}

/** Clusters with the repeats dropped, first one kept, and none that has the id
 *  of a stage: `diagramScene` throws on an id that names two things. */
export function uniqueClusters(pipeline: EffectPipeline): EffectCluster[] {
  const seen = new Set(pipeline.stages.map((s) => s.id));
  return (pipeline.clusters ?? []).filter((g) => (seen.has(g.id) ? false : (seen.add(g.id), true)));
}
