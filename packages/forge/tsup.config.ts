import { defineConfig } from 'tsup';
import { packagePreset } from '../../scripts/tsup-preset';

const external = ['react', 'react-dom', 'vite', /^@weasel-js\//, /^virtual:forge\//];

export default defineConfig([
  {
    ...packagePreset({
      entry: {
        index: 'src/index.ts',
        'vite/index': 'src/vite/index.ts',
        'frame/index': 'src/frame/index.ts',
        'shell/index': 'src/shell/index.ts',
        'csf/preview-api': 'src/csf/shims/preview-api.ts',
        'test/index': 'src/test/index.ts',
        'test/play': 'src/test/play.ts',
      },
      external,
    }),
    // Declarations come from `tsc -p tsconfig.build.json` after this build, which says why.
    dts: false,
    // Both configs build concurrently; a full clean here can delete the CLI config's output.
    clean: ['**/*', '!cli.js'],
  },
  {
    entry: { cli: 'src/cli/cli.ts' },
    format: ['esm'],
    platform: 'node',
    target: 'node24',
    banner: { js: '#!/usr/bin/env node' },
    external,
    clean: false,
  },
]);
