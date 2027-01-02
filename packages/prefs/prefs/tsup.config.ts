import { defineConfig } from 'tsup';
import { packagePreset } from '../../../scripts/tsup-preset';

export default defineConfig(packagePreset({ entry: { index: 'src/index.ts', edit: 'src/edit.entry.ts', react: 'src/react.ts', vite: 'src/vite.ts', node: 'src/node.ts' }, external: ['react', 'vite'] }));
