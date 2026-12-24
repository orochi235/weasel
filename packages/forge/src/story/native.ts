import { type ConfigSchema, f } from '@weasel-js/labkit/config';
import { isNative } from './define';
import { isForgePath } from './forgeKeys';
import { storyId, storyNameFromExport } from './ids';
import { timelineOf } from '../timeline/declare';
import type { LoadedStory, MetaSpec, StorySpec } from './types';
import { DEFAULT_LAYOUT } from '../protocol/messages';

/** `schema`, refused where its top level declares a key forge owns: the workshop strips those before `render`. */
function unreserved(schema: ConfigSchema<unknown>, exportName: string): ConfigSchema<unknown> {
  const taken = Object.keys(schema.nodes).find(isForgePath);
  if (taken !== undefined) throw new Error(`${exportName}: config may not declare "${taken}", a name forge keeps for itself`);
  return schema;
}

/**
 * Normalizes a module written with `meta` and `story`; exports that are not stories are skipped. `title` is the index
 * entry's, which wins over the meta's own: the index reads the meta without running it and can miss it, so taking
 * the meta's here would give one story two titles.
 */
export function loadNativeModule(mod: Record<string, unknown>, title: string, metaId?: string): LoadedStory[] {
  const metaSpec: MetaSpec = isNative(mod.default, 'meta') ? (mod.default as MetaSpec) : {};
  const stories: LoadedStory[] = [];
  for (const [exportName, value] of Object.entries(mod)) {
    if (exportName === 'default' || !isNative(value, 'story')) continue;
    const spec = value as StorySpec<unknown, unknown>;
    stories.push({
      id: storyId(metaId ?? title, exportName),
      title,
      name: spec.name || storyNameFromExport(exportName),
      exportName,
      config: spec.config ? unreserved(spec.config, exportName) : f.schema({}),
      initialState: spec.initialState ?? null,
      render: spec.render,
      decorators: [...(spec.decorators ?? []), ...(metaSpec.decorators ?? [])],
      layout: spec.layout ?? metaSpec.layout ?? DEFAULT_LAYOUT,
      viewport: spec.viewport ?? null,
      isolate: spec.isolate ?? metaSpec.isolate ?? null,
      play: spec.play ?? null,
      timeline: timelineOf(spec.timeline ?? metaSpec.timeline),
    });
  }
  return stories;
}
