/** Render pipelines, made once per program for each state a draw asks of it.
 *  WebGPU bakes blend, write masks and stencil compare, masks and op into a
 *  pipeline; only the stencil reference is set per draw. */
import { createPart } from '@weasel-js/registry';
import type { BlendFactor, BlendFactors } from '../../effects/compositeOp';
import type { GpuDrawState, GpuStencilState } from '../types';
import { ColorWrite } from './flags';
import type { WgpuGeometry } from './wgpuResources';
import type { WgpuProgram } from './wgpuProgram';
import type { WgslScalar } from './wgslReflect';
import { DEPTH_STENCIL, type PassAttachments } from './wgpuTargets';

const FACTORS: Readonly<Record<BlendFactor, GPUBlendFactor>> = {
  zero: 'zero', one: 'one', 'source-alpha': 'src-alpha', 'one-minus-source-alpha': 'one-minus-src-alpha',
  'destination-alpha': 'dst-alpha', 'one-minus-destination-alpha': 'one-minus-dst-alpha',
};

const STENCIL_OPS: Readonly<Record<GpuStencilState['pass'], GPUStencilOperation>> = {
  keep: 'keep', replace: 'replace', invert: 'invert', zero: 'zero',
};

/** Where a program reads an attribute no buffer of the geometry holds, the
 *  constant (0, 0, 0, 1) in the type the program declares it, as GL reads a disabled attribute: as floats, whose 1 is
 *  these bits, then as integers, signed and unsigned alike. */
export const DEFAULT_ATTRIBUTE = new Uint32Array([0, 0, 0, 0x3F800000, 0, 0, 0, 1]);

/** How a missing attribute of each scalar reads `DEFAULT_ATTRIBUTE`: WebGPU refuses a pipeline whose vertex format
 *  and shader input differ in base type. */
const DEFAULT_FORMATS: Readonly<Record<WgslScalar, { format: GPUVertexFormat; offset: number }>> = {
  f32: { format: 'float32x4', offset: 0 }, i32: { format: 'sint32x4', offset: 16 }, u32: { format: 'uint32x4', offset: 16 },
};

function blendOf(blend: BlendFactors | null): GPUBlendState | undefined {
  if (!blend) return undefined;
  const component: GPUBlendComponent = { srcFactor: FACTORS[blend.source], dstFactor: FACTORS[blend.destination], operation: 'add' };
  return { color: component, alpha: component };
}

/** The stencil a draw is drawn under, `null` neither testing nor writing. */
export function stencilState(stencil: GpuStencilState | null): Pick<GPUDepthStencilState, 'stencilFront' | 'stencilBack' | 'stencilReadMask' | 'stencilWriteMask'> {
  const face: GPUStencilFaceState = stencil
    ? { compare: stencil.compare, failOp: 'keep', depthFailOp: 'keep', passOp: STENCIL_OPS[stencil.pass] }
    : { compare: 'always', failOp: 'keep', depthFailOp: 'keep', passOp: 'keep' };
  return {
    stencilFront: face, stencilBack: face,
    stencilReadMask: stencil?.readMask ?? 0xFF, stencilWriteMask: stencil?.writeMask ?? 0,
  };
}

function stateKey(state: PipelineState): string {
  const b = state.blend ? `${state.blend.source}/${state.blend.destination}` : '-';
  const s = state.stencil
    ? `${state.stencil.compare}${state.stencil.readMask}.${state.stencil.writeMask}${state.stencil.pass}`
    : '-';
  return `${b}|${state.colorWrite ? 'c' : ''}${state.ids ? 'i' : ''}|${s}`;
}

type PipelineGeometry = Pick<WgpuGeometry, 'layoutKey' | 'layouts' | 'locations'>;
type PipelineTarget = Pick<PassAttachments, 'key' | 'format' | 'hasIds' | 'sampleCount' | 'stencil'>;
type PipelineState = Omit<GpuDrawState, 'program'>;

/** One pipeline a program was asked for, and what it was made from, so another program's can be made alike. */
export interface PipelineSlot {
  /** `null` once the GPU refused to make it. */
  pipeline: GPURenderPipeline | null;
  readonly geometry: PipelineGeometry;
  readonly target: PipelineTarget;
  readonly state: PipelineState;
}

/** A slot's own copy of its inputs: the ones a draw passes hold its buffers and textures. */
function slotFor(pipeline: GPURenderPipeline, geometry: PipelineGeometry, target: PipelineTarget, state: PipelineState): PipelineSlot {
  const { layoutKey, layouts, locations } = geometry;
  const { key, format, hasIds, sampleCount, stencil } = target;
  return {
    pipeline,
    geometry: { layoutKey, layouts, locations },
    target: { key, format, hasIds, sampleCount, stencil },
    state: {
      blend: state.blend && { ...state.blend }, colorWrite: state.colorWrite,
      stencil: state.stencil && { ...state.stencil }, ids: state.ids,
    },
  };
}

/** The locations `program` reads that `geometry` does not feed, each with the scalar it is read as. */
function missingInputs(program: WgpuProgram, geometry: PipelineGeometry): [location: number, scalar: WgslScalar][] {
  return [...program.entries.inputs].filter(([location]) => !geometry.locations.has(location));
}

/** The vertex buffers a draw binds after the geometry's own: one holding
 *  `DEFAULT_ATTRIBUTE`, where the program reads what the geometry lacks. */
export function needsDefaultAttribute(program: WgpuProgram, geometry: WgpuGeometry): boolean {
  return missingInputs(program, geometry).length > 0;
}

/** What a draw of `program` under `state` can write: the color and the ids it asks to, where the program has an
 *  output for each. The pipeline's write masks and the mipmaps a draw drops both read this, so they agree. */
export function drawWrites(program: WgpuProgram, state: { colorWrite: boolean; ids: boolean }): { color: boolean; ids: boolean } {
  const outputs = program.entries.outputs;
  return { color: state.colorWrite && outputs.has(0), ids: state.ids && outputs.has(1) };
}

/** The error scopes a pipeline is made under: every error that leaves it invalid. */
const TRIAL_SCOPES: readonly GPUErrorFilter[] = ['validation', 'out-of-memory', 'internal'];

/** Each device's pipeline answers still outstanding, those in every program's `unsettled`. */
const outstandingOf = createPart((_device: GPUDevice) => new Set<Promise<boolean | undefined>>());

/** Settles once `device` has answered for every pipeline asked of it, each refusal by then handed on as an
 *  uncaptured error. */
export async function pipelineAnswers(device: GPUDevice): Promise<void> {
  const waits = outstandingOf(device);
  while (waits.size > 0) await Promise.all(waits);
}

/** The pipeline a draw of `program` is drawn with, or `null` where the GPU
 *  refused it: an invalid pipeline set on a pass voids the whole submit. One
 *  the GPU has not yet answered for stays in `program.unsettled` until it does, beside a promise of its answer that
 *  settles once a refusal is recorded on the program. Out-of-memory failures alone can be retried by a later draw;
 *  validation and internal failures remain cached refusals. */
export function ensurePipeline(
  device: GPUDevice, program: WgpuProgram, geometry: PipelineGeometry, target: PipelineTarget, state: PipelineState,
): GPURenderPipeline | null {
  const key = `${geometry.layoutKey}|${target.key}|${stateKey(state)}`;
  const known = program.pipelines.get(key);
  if (known) return known.pipeline;
  const missing = missingInputs(program, geometry);
  const buffers: GPUVertexBufferLayout[] = [...geometry.layouts];
  if (missing.length > 0) {
    buffers.push({
      arrayStride: 0, stepMode: 'instance',
      attributes: missing.map(([shaderLocation, scalar]) => ({ shaderLocation, ...DEFAULT_FORMATS[scalar] })),
    });
  }
  const writes = drawWrites(program, state);
  const blend = blendOf(state.blend);
  const targets: GPUColorTargetState[] = [{
    format: target.format, blend, writeMask: writes.color ? ColorWrite.ALL : 0,
  }];
  if (target.hasIds) targets.push({ format: 'rgba8unorm', blend, writeMask: writes.ids ? ColorWrite.ALL : 0 });
  // An out-of-memory or internal error escapes a validation scope, and a pipeline it voids is as invalid.
  for (const filter of TRIAL_SCOPES) device.pushErrorScope(filter);
  const made = device.createRenderPipeline({
    layout: program.layout,
    vertex: { module: program.module, entryPoint: program.entries.vertex, buffers },
    fragment: { module: program.module, entryPoint: program.entries.fragment, targets },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    multisample: { count: target.sampleCount },
    ...(target.stencil && {
      depthStencil: { format: DEPTH_STENCIL, depthWriteEnabled: false, depthCompare: 'always', ...stencilState(state.stencil) },
    }),
  });
  const slot = slotFor(made, geometry, target, state);
  // Popped innermost first, then put back in the order they were pushed.
  const popped = TRIAL_SCOPES.map(() => device.popErrorScope()).reverse();
  const waits = outstandingOf(device);
  const settle = (): void => {
    program.unsettled.delete(made);
    waits.delete(answered);
  };
  const answered = Promise.all(popped).then((found) => {
    settle();
    const errors = found.filter((e): e is GPUError => e !== null);
    if (errors.length === 0) return false;
    const retry = found[1] !== null && found[0] === null && found[2] === null;
    const report = program.refusePipeline(slot, errors[0].message, retry);
    if (retry && program.pipelines.get(key) === slot) program.pipelines.delete(key);
    // Handed on as the scopes found them, so a listener for uncaptured errors still hears each.
    if (report && typeof GPUUncapturedErrorEvent !== 'undefined') {
      for (const error of errors) device.dispatchEvent(new GPUUncapturedErrorEvent('uncapturederror', { error }));
    }
    return true;
  }, () => { settle(); return undefined; });
  program.unsettled.set(made, answered);
  waits.add(answered);
  program.pipelines.set(key, slot);
  return made;
}

/** Make `candidate`'s pipeline for each state `predecessor` has a working one for, and give the answers the trial
 *  still waits on: each of `predecessor`'s pipelines the GPU has not yet answered for (whose state the candidate is
 *  tried in once it works), and each of `candidate`'s. None, and the trial is answered. */
export function trialWaits(device: GPUDevice, candidate: WgpuProgram, predecessor: WgpuProgram): Promise<unknown>[] {
  const waits: Promise<unknown>[] = [];
  for (const { pipeline, geometry, target, state } of predecessor.pipelines.values()) {
    if (!pipeline) continue;
    const before = predecessor.unsettled.get(pipeline);
    if (before) {
      waits.push(before);
      continue;
    }
    const made = ensurePipeline(device, candidate, geometry, target, state);
    const answer = made && candidate.unsettled.get(made);
    if (answer) waits.push(answer);
  }
  return waits;
}
