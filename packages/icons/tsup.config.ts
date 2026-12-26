import { defineConfig } from 'tsup';
import { packagePreset } from '../../scripts/tsup-preset';

export default defineConfig(packagePreset({ entry: { index: 'src/index.ts', shapes: 'src/shapes.ts', mark: 'src/mark.ts', react: 'src/react.ts' } }));
