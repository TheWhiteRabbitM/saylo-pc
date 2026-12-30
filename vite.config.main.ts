import { resolve } from 'path';

import { type UserConfigFn } from 'vite';

import { folders, title, version } from './config/index.js';

const config: UserConfigFn = async ({ mode }) => {
  const { defineConfig } = await import('vite');
  // @ts-expect-error Broken types
  const { default: target } = await import('vite-plugin-target');

  const isDev = mode === 'development';

  const rendererSource = process.env['RENDERER_SOURCE'] || (isDev ? 'localhost' : 'filesystem');

  return defineConfig({
    mode,
    cacheDir: resolve(folders.cache, 'vite-main'),
    define: {
      'process.env.PRODUCT_NAME': JSON.stringify(title),
      'process.env.VERSION': JSON.stringify(version),
      'process.env.RENDERER_SOURCE': JSON.stringify(rendererSource),
    },
    resolve: {
      tsconfigPaths: true,
      // output format is cjs — resolve deps to their cjs builds so `import.meta` never reaches the bundle
      conditions: ['node', 'require'],
    },
    build: {
      sourcemap: false,
      outDir: folders.devBuild,
      emptyOutDir: false,
      lib: {
        entry: folders.entrypoint.main,
        fileName: () => 'main.cjs',
        formats: ['cjs'],
      },
      rolldownOptions: {
        output: {
          globals: {
            process: 'process',
          },
        },
      },
    },
    plugins: [target({ 'electron-main': {} })],
  });
};

export default config;
