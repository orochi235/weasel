import { plotMarkOf } from './plotScene';

/** Only the plot root has independent geometry. Its marks are rebuilt from its data. */
export function plotResizable(scene: { get(id: never): { data: unknown } | undefined }): (id: string) => boolean {
  return (id) => plotMarkOf(scene.get(id as never)) === null;
}
