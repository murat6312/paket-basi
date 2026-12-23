// Shortcuts shown when the app's icon is held down: they open a screen of the app by its link.
const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod, withInfoPlist, withStringsXml } = require('expo/config-plugins');

// Icons: Material Symbols (Apache 2.0) on Android, SF Symbols on the iPhone.
const SHORTCUTS = [
  {
    id: 'goruntu_ekle',
    label: 'Görüntü ekle',
    path: 'tara?kaynak=galeri',
    sf: 'photo.on.rectangle.angled',
    icon: 'M22,16V4c0,-1.1 -0.9,-2 -2,-2H8c-1.1,0 -2,0.9 -2,2v12c0,1.1 0.9,2 2,2h12c1.1,0 2,-0.9 2,-2zM11,12l2.03,2.71L16,11l4,5H8l3,-4zM2,6v14c0,1.1 0.9,2 2,2h14v-2H4V6H2z',
  },
  {
    id: 'fis_cek',
    label: 'Fiş çek',
    path: 'tara?kaynak=kamera',
    sf: 'camera',
    icon: 'M12,12m-3.2,0a3.2,3.2 0,1 1,6.4 0a3.2,3.2 0,1 1,-6.4 0M9,2L7.17,4H4c-1.1,0 -2,0.9 -2,2v12c0,1.1 0.9,2 2,2h16c1.1,0 2,-0.9 2,-2V6c0,-1.1 -0.9,-2 -2,-2h-3.17L15,2H9zM12,17c-2.76,0 -5,-2.24 -5,-5s2.24,-5 5,-5 5,2.24 5,5 -2.24,5 -5,5z',
  },
  {
    id: 'kazanc_yaz',
    label: 'Kazanç yaz',
    path: 'kayit',
    sf: 'banknote',
    icon: 'M19,14V6c0,-1.1 -0.9,-2 -2,-2H3c-1.1,0 -2,0.9 -2,2v8c0,1.1 0.9,2 2,2h14c1.1,0 2,-0.9 2,-2zM10,13c-1.66,0 -3,-1.34 -3,-3s1.34,-3 3,-3 3,1.34 3,3 -1.34,3 -3,3zM23,7v11c0,1.1 -0.9,2 -2,2H4v-2h17V7h2z',
  },
];

module.exports = function withShortcuts(config, { color }) {
  const link = (s) => `${config.scheme}://${s.path}`;

  config = withInfoPlist(config, (c) => {
    c.modResults.UIApplicationShortcutItems = SHORTCUTS.map((s) => ({
      UIApplicationShortcutItemType: link(s),
      UIApplicationShortcutItemTitle: s.label,
      UIApplicationShortcutItemIconSymbolName: s.sf,
    }));
    return c;
  });

  config = withStringsXml(config, (c) => {
    for (const s of SHORTCUTS) {
      c.modResults = AndroidConfig.Strings.setStringItem([{ $: { name: `kisayol_${s.id}` }, _: s.label }], c.modResults);
    }
    return c;
  });
  config = withAndroidManifest(config, (c) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
    activity['meta-data'] = [...(activity['meta-data'] ?? []), { $: { 'android:name': 'android.app.shortcuts', 'android:resource': '@xml/shortcuts' } }];
    return c;
  });
  return withDangerousMod(config, [
    'android',
    (c) => {
      const res = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res');
      const write = (file, text) => {
        fs.mkdirSync(path.dirname(path.join(res, file)), { recursive: true });
        fs.writeFileSync(path.join(res, file), `<?xml version="1.0" encoding="utf-8"?>\n${text}\n`);
      };
      for (const s of SHORTCUTS) {
        write(
          `drawable/kisayol_${s.id}.xml`,
          `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
  <path android:fillColor="${color}" android:pathData="${s.icon}" />
</vector>`,
        );
      }
      const items = SHORTCUTS.map(
        (s) => `  <shortcut android:shortcutId="${s.id}" android:enabled="true" android:icon="@drawable/kisayol_${s.id}" android:shortcutShortLabel="@string/kisayol_${s.id}">
    <intent android:action="android.intent.action.VIEW" android:targetPackage="${c.android.package}" android:targetClass="${c.android.package}.MainActivity" android:data="${link(s)}" />
  </shortcut>`,
      );
      write('xml/shortcuts.xml', `<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">\n${items.join('\n')}\n</shortcuts>`);
      return c;
    },
  ]);
};
