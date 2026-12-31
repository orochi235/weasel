/** Tracks accepted writes so an endpoint sample cannot finish a motion it redirected. */
export function createSteering() {
  let version = 0;
  return {
    accepted() { version += 1; },
    during(sample: () => void): boolean {
      const before = version;
      sample();
      return version !== before;
    },
  };
}
