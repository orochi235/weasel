import type { EffectPipeline, EffectRun } from '../types';
import { createOwnedPass, type RunPipelineOptions } from './pass';
import { createPreviewLedger, previewsOf } from './previews';

/**
 * One whole run of `pipeline`, stage by stage in `runOrder`. A stage with
 * inputs none of which a value reaches is skipped; a bypassed stage passes its
 * first input of each output's type through; a throwing evaluator sets the
 * stage's `error` and leaves what it feeds unreached, while a value kind whose
 * `show` or `preview` throws sets the `error` and still feeds what the stage
 * made to the stages after it; stages on a cycle never
 * run. Every value the run made is disposed before it resolves, except one
 * that is itself a preview in the run; the previews are the caller's to close. Rejects once `signal` aborts, closing
 * the previews it made.
 */
export async function runPipeline(pipeline: EffectPipeline, opts: RunPipelineOptions): Promise<EffectRun> {
  const ledger = createPreviewLedger();
  const pass = createOwnedPass(pipeline, opts, ledger);
  try {
    while ((await pass.step()) !== undefined);
    ledger.hold(previewsOf(pass.run));
    return pass.run;
  } finally {
    pass.dispose();
  }
}
