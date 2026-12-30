import { appId, author, folders, title } from './config/index.js';

const CURRENT_YEAR = new Date().getFullYear();

/**
 * @type {import('electron-builder').Configuration}
 *
 * @see https://www.electron.build/configuration
 */
export default {
  appId,
  productName: title,
  copyright: `Copyright © ${CURRENT_YEAR} — Parity Technologies and ${author}. GPL-3.0`,

  directories: {
    app: folders.devBuild,
    output: folders.prodBuild,
  },

  // Vite bundles every dependency into the build, so none travels as a module.
  files: ['**/*', '!**/*.map', '!**/node_modules/**'],
  extraResources: [{ from: `${folders.root}/LICENSE`, to: 'LICENSE.txt' }],
  electronLanguages: ['en-US', 'it', 'es', 'fr', 'de'],

  electronFuses: {
    runAsNode: false,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: false,
    enableEmbeddedAsarIntegrityValidation: true,
    onlyLoadAppFromAsar: true,
  },

  win: {
    icon: `${folders.resources}/icons/icon.ico`,
    target: [
      { target: 'nsis', arch: ['x64'] },
      { target: 'portable', arch: ['x64'] },
    ],
  },

  nsis: {
    include: `${folders.resources}/installer.nsh`,
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    // The keys the pairing leaves on this computer go with the app.
    deleteAppDataOnUninstall: true,
    installerLanguages: ['en_US', 'it_IT', 'es_ES', 'fr_FR', 'de_DE'],
    artifactName: 'SayLo-PC-Setup-${version}-${arch}.${ext}',
  },

  portable: {
    artifactName: 'SayLo-PC-Portable-${version}-${arch}.${ext}',
  },

  // No update server exists: a new version is installed by hand.
  publish: null,

  compression: 'normal',
};
