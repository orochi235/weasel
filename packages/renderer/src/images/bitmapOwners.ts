/** Cache entries may share a decoded bitmap, even when its maker also named it. */
let owners = new WeakMap<object, number>();

export function hasBitmapOwner(bitmap: object): boolean {
  return owners.has(bitmap);
}

export function owned(bitmap: ImageBitmap): void {
  owners.set(bitmap, (owners.get(bitmap) ?? 0) + 1);
}

/** Return whether giving up one entry leaves the bitmap without an owner. */
export function disown(bitmap: ImageBitmap): boolean {
  const left = (owners.get(bitmap) ?? 0) - 1;
  if (left > 0) {
    owners.set(bitmap, left);
    return false;
  }
  owners.delete(bitmap);
  return true;
}

export function _resetBitmapOwnersForTests(): void {
  owners = new WeakMap();
}
