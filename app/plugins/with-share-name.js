// The iPhone's share menu shows the name of the extension, which expo-sharing calls "expo-sharing-extension".
// Listed before "expo-sharing" in app.json, because the plugin listed last writes its files first.
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

module.exports = (config) =>
  withDangerousMod(config, [
    'ios',
    (c) => {
      const file = path.join(c.modRequest.platformProjectRoot, 'expo-sharing-extension', 'Info.plist');
      const plist = fs.readFileSync(file, 'utf8');
      const named = plist.replace(/(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*/, `$1${c.name}`);
      if (named === plist) throw new Error('with-share-name: no CFBundleDisplayName in ' + file);
      fs.writeFileSync(file, named);
      return c;
    },
  ]);
