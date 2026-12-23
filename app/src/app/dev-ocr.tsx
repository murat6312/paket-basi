// Development only: reads every image in <documents>/ocr-in and writes the OCR and parse results to
// <documents>/ocr-out.json, so a batch of real screenshots can become parser fixtures. Copy images in with:
//   adb push x.png /data/local/tmp/ && adb shell run-as <package> cp /data/local/tmp/x.png files/ocr-in/
import { Directory, File, Paths } from 'expo-file-system';
import { Redirect } from 'expo-router';
import { useState } from 'react';

import { scanPhoto } from '@/features/scan/statement';
import { today } from '@/lib/dates';
import { Body, Button, Screen } from '@/ui/kit';
import TextReader from '../../modules/text-reader';

export default function DevOcrScreen() {
  const [status, setStatus] = useState('');
  if (!__DEV__) return <Redirect href="/" />;

  const run = async () => {
    const dir = new Directory(Paths.document, 'ocr-in');
    if (!dir.exists) dir.create();
    const files = dir.list().filter((f): f is File => f instanceof File);
    // logcat cuts long lines, so results go to <documents>/ocr-out.json (read with run-as cat).
    const results: Record<string, unknown> = {};
    let done = 0;
    for (const f of files) {
      try {
        const ocr = await TextReader.recognize(f.uri);
        results[f.name] = { ocr, scan: scanPhoto(ocr, today()) };
      } catch (e) {
        results[f.name] = { error: String(e) };
      }
      setStatus(`${++done}/${files.length}`);
    }
    const out = new File(Paths.document, 'ocr-out.json');
    if (out.exists) out.delete();
    out.create();
    await out.write(JSON.stringify(results));
    setStatus(`BITTI ${done}`);
  };

  return (
    <Screen>
      <Button testID="ocr-run" title="Klasördeki görüntüleri oku" onPress={run} />
      <Body>{status}</Body>
    </Screen>
  );
}
