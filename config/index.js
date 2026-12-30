import { resolve } from 'node:path';

import packageJson from '../package.json' with { type: 'json' };

const { author: AUTHOR, description: DESCRIPTION, name: NAME, version: VERSION } = packageJson;

// Electron derives the user-data directory from the packaged name.
export const name = NAME;
export const version = VERSION;
export const description = DESCRIPTION;
export const author = AUTHOR.name;

export const appId = 'app.saylo.desktop';
export const title = 'SayLo';

export const main = {
  window: {
    width: 720,
    defaultWidth: 1180,
    height: 560,
    defaultHeight: 780,
  },
};

const rendererUrl = new URL('https://localhost:4000');

export const renderer = {
  server: {
    origin: rendererUrl.origin,
    protocol: rendererUrl.protocol,
    host: rendererUrl.hostname,
    port: parseInt(rendererUrl.port),
  },
};

export const folders = {
  entrypoint: {
    main: resolve('./main/index.ts'),
    preload: resolve('./main/preload.ts'),
    renderer: resolve('./src/index.html'),
    // Dedicated A/V call window preload cjs lib. The call UI itself is the
    // `/call` route in the main renderer bundle (not a separate page); this
    // preload delivers the launch params + MessagePort into that window.
    callWindowPreload: resolve('./main/call-window-preload.ts'),
  },

  root: resolve('./'),
  mainRoot: resolve('./main'),
  rendererRoot: resolve('./src'),
  resources: resolve('./main/resources'),

  devBuild: resolve('./release/build'),
  prodBuild: resolve('./release/dist'),

  coverage: resolve('./.coverage'),
  cache: resolve('./node_modules/.cache'),
  tmp: resolve('./node_modules/.tmp'),
};
