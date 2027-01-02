import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { EffectPipeline } from '../types';
import { osc, realSetup, stage, wire } from './liveRunner.fixture';
import { audioStageNodes, type AudioSources, type AudioStageNode } from './nodes';
import { useFollowAudioRunner } from './useFollowAudioRunner';

afterEach(cleanup);

describe('useFollowAudioRunner', () => {
  it('brings one render\'s pipeline and sources to the graph together', async () => {
    const shipped = audioStageNodes['audio.file']!;
    const built: unknown[] = [];
    const file: AudioStageNode = { ...shipped, build: (ctx, settings, levels) => {
      built.push(settings.buffer);
      return shipped.build(ctx, settings, levels);
    } };
    const { runner, ctx } = realSetup(osc(), { 'audio.file': file });
    await runner.play();
    const buffer = () => ctx.createBuffer(1, 8, 8000) as never as AudioBuffer;
    const old = buffer();
    const { rerender } = renderHook(
      ({ pipeline, sources }: { pipeline: EffectPipeline; sources: AudioSources }) => useFollowAudioRunner(runner, { pipeline, sources, previews: 'off' }),
      { initialProps: { pipeline: osc(), sources: { audio: old } } },
    );
    const fresh = buffer();
    const withFile = osc();
    rerender({
      pipeline: { stages: [...withFile.stages, stage('file', 'audio.file')], wires: [...withFile.wires, wire('file', 'out')] },
      sources: { audio: fresh },
    });
    expect(built).toEqual([fresh]);
  });
});
