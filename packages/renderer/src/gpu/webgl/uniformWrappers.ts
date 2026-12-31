import { getOwn } from '@weasel-js/registry';
import { scanGlsl } from '../../shaders/glslSource';
import type { GpuUniformArray, GpuUniformData, GpuUniformType } from '../types';
import { UNIFORM_COMPONENTS } from '../uniformTypes';
import { setUniformData } from './uniformUpload';

interface Member {
  readonly type: string;
  readonly name: string;
}

interface Shape {
  readonly uniforms: Map<string, string>;
  readonly structs: Map<string, readonly Member[]>;
}

function members(declaration: string): Member[] {
  const head = /^(?:(?:highp|mediump|lowp) )?(\w+) (.+)$/.exec(declaration.trim());
  if (!head) return [];
  return head[2].split(' , ').flatMap((item) => {
    const name = /^(\w+)(?: \[.*\])?$/.exec(item.trim())?.[1];
    return name ? [{ type: head[1], name }] : [];
  });
}

function readShape(source: string): Shape {
  const uniforms = new Map<string, string>();
  const structs = new Map<string, readonly Member[]>();
  const code = /\bstruct\b/.test(source) && scanGlsl(source)?.tokens.map((token) => token.text).join(' ');
  if (!code) return { uniforms, structs };
  for (const [, name, body] of code.matchAll(/\bstruct (\w+) \{ ([^{}]*)\}/g)) {
    const fields = body.split(';').filter((field) => field.trim());
    const parsed = fields.map(members);
    structs.set(name, parsed.every((field) => field.length > 0) ? parsed.flat() : []);
  }
  for (const [, declaration] of code.matchAll(/\buniform ([^;{}]+);/g)) {
    for (const { name, type } of members(declaration)) uniforms.set(name, type);
  }
  return { uniforms, structs };
}

export interface UniformWrapper extends GpuUniformArray {
  readonly array: boolean;
  readonly locations: ReadonlyMap<number, WebGLUniformLocation>;
}

interface Slot {
  readonly indices: readonly number[];
  readonly location: WebGLUniformLocation;
}

function addAliases(shape: Shape, path: string, location: WebGLUniformLocation, add: (name: string, slot: Slot) => void): void {
  const parts = path.split('.');
  const names = parts.map((part) => part.replace(/\[.*$/, ''));
  let type = shape.uniforms.get(names[0]);
  let first = 0;
  for (let i = 1; i < parts.length && type; i++) {
    const fields = shape.structs.get(type);
    if (fields?.length !== 1) first = i;
    type = fields?.find((field) => field.name === names[i])?.type;
  }
  if (!type || shape.structs.has(type)) return;
  const axes = (name: string) => Array.from(name.matchAll(/\[(\d+)\]/g), (match) => Number(match[1]));
  for (let i = first; i < parts.length - 1; i++) {
    const prefix = parts.slice(0, i).join('.');
    const head = prefix ? prefix + '.' : '';
    const indices = axes(parts.slice(i + 1).join('.'));
    add(head + parts[i], { indices, location });
    if (parts[i] !== names[i]) add(head + names[i], { indices: [...axes(parts[i]), ...indices], location });
  }
}

function flatten(type: string, slots: readonly Slot[]): UniformWrapper {
  const dimensions = slots.reduce<number[]>((sizes, { indices }) => indices.map((index, axis) =>
    Math.max(index + 1, sizes[axis] ?? 0)), []);
  const locations = new Map<number, WebGLUniformLocation>();
  for (const { indices, location } of slots) {
    const index = indices.reduce((at, value, axis) => at * dimensions[axis] + value, 0);
    locations.set(index, location);
  }
  return { type, array: dimensions.length > 0, size: dimensions.reduce((size, count) => size * count, 1), locations };
}

/** Resolve only wrappers whose source declarations prove they have one member. Link reflection supplies the leaves. */
export function uniformWrappers(
  stages: readonly string[], linked: readonly WebGLActiveInfo[], types: ReadonlyMap<number, string>,
  locate: (path: string) => WebGLUniformLocation | null,
): Map<string, UniformWrapper> {
  const shapes = stages.map(readShape);
  const groups = new Map<string, { type: string; slots: Slot[] }>();
  if (!shapes.some((shape) => shape.structs.size > 0)) return new Map();
  for (const { name, size, type: enumType } of linked) {
    const type = types.get(enumType);
    const root = /^(\w+)(?:\[\d+\])*\./.exec(name)?.[1];
    if (!root || !type || type.startsWith('sampler')) continue;
    const shape = shapes.find(({ uniforms }) => uniforms.has(root));
    if (!shape) continue;
    for (let i = 0; i < size; i++) {
      const path = i === 0 ? name : name.replace(/\[0\]$/, `[${i}]`);
      const location = locate(path);
      if (location === null) continue;
      addAliases(shape, path, location, (alias, slot) => {
        const group = groups.get(alias);
        if (group) group.slots.push(slot);
        else groups.set(alias, { type, slots: [slot] });
      });
    }
  }
  return new Map(Array.from(groups, ([name, { type, slots }]) => [name, flatten(type, slots)]));
}

export function writeWrapper(
  gl: WebGL2RenderingContext, wrapper: UniformWrapper, type: GpuUniformType,
  data: GpuUniformData, offset: number, length: number,
): void {
  const width = getOwn(UNIFORM_COMPONENTS, type)!;
  for (const [index, location] of wrapper.locations) {
    if (index * width < length) setUniformData(gl, location, type, data, offset + index * width, width);
  }
}
