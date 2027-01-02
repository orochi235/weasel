import { defineConfig } from 'tsup';
import { packagePreset } from '../../scripts/tsup-preset';

export default defineConfig(packagePreset({
  entry: { index: 'src/index.ts', 'kit-settings': 'src/kit-settings.ts', 'test-seams': 'src/test-seams.ts' },
  external: ['react'],
}));
