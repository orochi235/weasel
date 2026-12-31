const versions = new WeakMap<object, number>();

export function loadVersion(scene: object): number {
  return versions.get(scene) ?? 0;
}

export function markLoaded(scene: object): void {
  versions.set(scene, loadVersion(scene) + 1);
}
