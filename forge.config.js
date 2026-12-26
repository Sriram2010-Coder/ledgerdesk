const os = require('node:os');
const path = require('node:path');

module.exports = {
  packagerConfig: {
    asar: true,
    ignore: [
      /^\/out($|\/)/,
      /^\/android($|\/)/,
      /^\/\.git($|\/)/,
      /^\/\.github($|\/)/,
      /^\/rust\/.*\/target($|\/)/,
      /^\/2026-/,
      /^\/.*\.md$/
    ],
    appBundleId: 'com.ledgerdesk.desktop',
    executableName: 'LedgerDesk',
    icon: path.join(__dirname, 'assets', 'icon'),
    download: {
      cacheRoot: path.join(os.tmpdir(), 'ledgerdesk-electron-cache')
    }
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin'],
      config: {}
    },
    {
      name: '@electron-forge/maker-zip',
      platforms: ['win32'],
      config: {}
    }
  ]
};
