const os = require('node:os');
const path = require('node:path');

module.exports = {
  packagerConfig: {
    asar: true,
    appBundleId: 'com.ledgerdesk.desktop',
    executableName: 'LedgerDesk',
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
