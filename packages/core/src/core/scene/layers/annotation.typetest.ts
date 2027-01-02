import { isAnnotationNode } from './annotation';
import type { NodeId, Scene } from '../types';

type Getter = Parameters<typeof isAnnotationNode>[0]['get'];
type Accepts<G> = G extends Getter ? true : false;
type Assert<T extends true> = T;

export type SceneGetter = Assert<Accepts<Scene<unknown, string>['get']>>;
export type StringGetter = Assert<Accepts<(id: string) => undefined>>;

// @ts-expect-error A node ID is a string.
export type NumberGetter = Assert<Accepts<(id: number) => undefined>>;

// @ts-expect-error A node ID cannot satisfy an unrelated string brand.
export type OtherIdGetter = Assert<Accepts<(id: NodeId & { readonly otherBrand: true }) => undefined>>;
