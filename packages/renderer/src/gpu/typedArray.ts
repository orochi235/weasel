type TypedArrayByName = {
  Float32Array: Float32Array;
  Float64Array: Float64Array;
  Int32Array: Int32Array;
  Uint16Array: Uint16Array;
  Uint32Array: Uint32Array;
};

const typedArrayTag = Object.getOwnPropertyDescriptor(
  Object.getPrototypeOf(Uint8Array.prototype) as object, Symbol.toStringTag,
)?.get;

export function isTypedArray<K extends keyof TypedArrayByName>(value: unknown, name: K): value is TypedArrayByName[K] {
  return typedArrayTag?.call(value) === name;
}
