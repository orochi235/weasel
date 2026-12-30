import { defineConfig } from 'tsup';
import { packagePreset } from '../../scripts/tsup-preset';

// The stylesheets are exported from `src` as they are, so a checkout serves them with no build. A bundler would
// rewrite fonts.css's `../fonts/*.woff2` URLs, which are deliberately relative to the published package root.
export default defineConfig(
  packagePreset({
    entry: {
      index: 'src/index.ts',
      react: 'src/react.tsx',
      engine: 'src/engine.ts',
      prefs: 'src/prefs.ts',
      'themes/win9x': 'src/themes/win9x.ts',
      'themes/platinum': 'src/themes/platinum.ts',
    },
    external: ['react'],
  }),
);
