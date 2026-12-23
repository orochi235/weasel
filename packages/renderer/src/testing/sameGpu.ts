/** What each backend draws on, as its API names it. */
export interface Rasterizers {
  /** `unmasked` when `WEBGL_debug_renderer_info` gave the name: any other may stand for anything. */
  readonly gl: { readonly name: string; readonly unmasked: boolean };
  /** `name` is the adapter's vendor, architecture, and description, those it gives. */
  readonly gpu: { readonly name: string; readonly vendor: string };
}

const SOFTWARE = /swiftshader|llvmpipe|softpipe|lavapipe|basic render|\bwarp\b/i;

const VENDORS: readonly (readonly [string, RegExp])[] = [
  ['apple', /\bapple\b/i],
  ['nvidia', /\bnvidia\b|\bgeforce\b|\bquadro\b/i],
  ['amd', /\bamd\b|\bati\b|\bradeon\b/i],
  ['intel', /\bintel\b/i],
  ['qualcomm', /\bqualcomm\b|\badreno\b/i],
  ['arm', /\barm\b|\bmali\b/i],
  ['img-tec', /\bimg-tec\b|\bimagination\b|\bpowervr\b/i],
];

/** The one hardware vendor `name` names, or `null` where it names none or several. */
function vendorOf(name: string): string | null {
  const named = VENDORS.filter(([, pattern]) => pattern.test(name));
  return named.length === 1 ? named[0][0] : null;
}

/** Whether the names show both backends on hardware of one vendor. A name that does not say is a no. */
export function sameGpu({ gl, gpu }: Rasterizers): boolean {
  if (!gl.unmasked || SOFTWARE.test(gl.name) || SOFTWARE.test(gpu.name)) return false;
  const vendor = vendorOf(gl.name);
  return vendor !== null && vendor === vendorOf(gpu.vendor);
}
