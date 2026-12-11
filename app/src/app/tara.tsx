import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';

import { saveExpense, saveWorkEntry } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { EXPENSE_LABELS, EXPENSE_TYPES } from '@/features/ledger/types';
import { batchFlags, type DraftForm, fromForm, readForm, toForm } from '@/features/scan/draft';
import { dayFromPhoto } from '@/features/scan/parse';
import { scanPhoto } from '@/features/scan/statement';
import { today } from '@/lib/dates';
import { DayPicker } from '@/ui/DayPicker';
import { Body, Button, Card, Chips, closeForm, Field, Label, Screen, Segmented } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import TextReader from '../../modules/text-reader';

// One photo gives one card, or one card per relevant row when it is a bank statement.
type Item = {
  key: string;
  uri: string;
  status: 'okunuyor' | 'hazir' | 'hata' | 'kaydedildi' | 'atlandi';
  form?: DraftForm;
  note?: string;
};

export default function ScanScreen() {
  const { kaynak } = useLocalSearchParams<{ kaynak?: 'galeri' | 'kamera' }>();
  const { db, data, refresh } = useLedger();
  const c = useColors();
  const [items, setItems] = useState<Item[]>([]);
  const started = useRef(false);

  const update = (key: string, patch: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const setForm = (key: string, patch: Partial<DraftForm>) =>
    setItems((list) => list.map((i) => (i.key === key && i.form ? { ...i, form: { ...i.form, ...patch } } : i)));

  const pick = async (from: 'galeri' | 'kamera') => {
    if (!data) return;
    let result: ImagePicker.ImagePickerResult;
    if (from === 'kamera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Kamera izni gerekli', 'Fişin fotoğrafını çekmek için kamera iznini ver ya da galeriden seç.');
        return;
      }
      result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 });
    } else {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 20,
        exif: true,
        quality: 1,
      });
    }
    if (result.canceled) return;

    const fresh = result.assets.filter((a) => !items.some((i) => i.uri === a.uri));
    setItems((list) => [...list, ...fresh.map((a) => ({ key: a.uri, uri: a.uri, status: 'okunuyor' as const }))]);
    const defaultPlatform = data.entries[0]?.platformId ?? data.platforms.find((p) => p.active)?.id ?? null;
    // The district is not on the screenshot: start from the last one used, shown on the card so it can be corrected.
    const defaultArea = data.entries.find((e) => e.area)?.area ?? null;
    for (const asset of fresh) {
      try {
        const ocr = await TextReader.recognize(asset.uri);
        const photoDay = dayFromPhoto(asset.fileName, asset.exif?.DateTimeOriginal ?? asset.exif?.DateTime) ?? today();
        // Development builds log what was read, to turn real photos into parser test cases.
        if (__DEV__) console.log(`OCR_JSON ${JSON.stringify(ocr)}`);
        const scan = scanPhoto(ocr, photoDay);
        const note =
          scan.kind === 'ekstre'
            ? `Hesap hareketinden ${scan.drafts.length} kayıt${scan.skipped ? `, ${scan.skipped} ilgisiz satır atlandı` : ''}`
            : undefined;
        const cards: Item[] = scan.drafts.map((d, n) => ({
          key: `${asset.uri}#${n}`,
          uri: asset.uri,
          status: 'hazir',
          form: toForm(d, data, defaultPlatform, defaultArea),
          note: n === 0 ? note : undefined,
        }));
        setItems((list) => list.flatMap((i) => (i.key === asset.uri ? cards : [i])));
      } catch {
        update(asset.uri, { status: 'hata' });
      }
    }
  };

  useEffect(() => {
    if (started.current || !data) return;
    started.current = true;
    pick(kaynak === 'kamera' ? 'kamera' : 'galeri');
    // Runs once when the screen opens; `pick` reads the latest state itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const saveOne = async (item: Item): Promise<boolean> => {
    const s = item.form && fromForm(item.form);
    if (!s) return false;
    if (s.kind === 'gelir') await saveWorkEntry(db, s.entry);
    else await saveExpense(db, s.expense);
    update(item.key, { status: 'kaydedildi' });
    return true;
  };

  const ready = items.filter((i) => i.status === 'hazir');
  const reading = items.some((i) => i.status === 'okunuyor');
  // Checked on every change: against the ledger and against the other cards of this batch.
  const saveables = ready.map((i) => (i.form ? fromForm(i.form) : null));
  const flags = data ? batchFlags(saveables, data) : [];
  const flagsOf = (item: Item) => flags[ready.indexOf(item)] ?? { duplicate: false, overlap: false };
  // "Save all" leaves duplicates, double counts, and unsure cards until the courier has typed an amount.
  const toSave = ready.filter((i, n) => !flags[n]?.duplicate && !flags[n]?.overlap && !(i.form?.unsure && saveables[n] == null));

  const saveAll = async () => {
    let missing = 0;
    for (const i of toSave) if (!(await saveOne(i))) missing++;
    await refresh();
    if (missing > 0) {
      Alert.alert('Eksik ya da okunamayan alan var', `${missing} kartta tutar boş ya da bir alan okunamadı. Düzeltip tek tek kaydedebilirsin.`);
    } else if (ready.length === toSave.length) {
      closeForm();
    }
  };

  return (
    <Screen edges={[]}>
      {items.length === 0 ? (
        <Card>
          <Body>
            Platform uygulamasındaki kazanç ekranının, banka ya da cüzdan uygulamandaki hesap hareketlerinin ekran görüntüsünü veya yakıt, bakım fişinin fotoğrafını seç. Yazılar telefonunda okunur;
            hiçbir yere gönderilmez.
          </Body>
        </Card>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button kind="secondary" title="Galeriden seç" onPress={() => pick('galeri')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button kind="secondary" title="Fotoğraf çek" onPress={() => pick('kamera')} />
        </View>
      </View>

      {items.map((item) => (
        <Card key={item.key} style={item.status === 'kaydedildi' || item.status === 'atlandi' ? { opacity: 0.5 } : undefined}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Image source={{ uri: item.uri }} style={{ width: 56, height: 90, borderRadius: 6 }} contentFit="cover" />
            <View style={{ flex: 1 }}>
              {item.status === 'okunuyor' ? <ActivityIndicator color={c.accent} /> : null}
              {item.status === 'hata' ? <Body>Bu görüntüdeki yazılar okunamadı.</Body> : null}
              {item.status === 'kaydedildi' ? <Body bold>Kaydedildi</Body> : null}
              {item.status === 'atlandi' ? <Body>Atlandı</Body> : null}
              {item.status === 'hazir' && item.form ? (
                <Segmented
                  options={[
                    { value: 'gelir', label: 'Kazanç' },
                    { value: 'masraf', label: 'Masraf' },
                  ]}
                  value={item.form.kind}
                  onChange={(kind) => setForm(item.key, kind === 'gelir' && !item.form!.gross ? { kind, gross: item.form!.amount } : { kind })}
                />
              ) : null}
            </View>
          </View>

          {item.status === 'hazir' && item.form ? (
            <>
              {item.note ? <Label>{item.note}</Label> : null}
              {item.form.unsure ? (
                <Text style={{ color: c.bad }}>
                  Bu görüntüde kazanç ya da masraf tutarı bulamadım. Yanlış görüntüyse Atla; değilse tutarı kendin yaz. Tutarı yazana kadar
                  “Hepsini kaydet” bunu atlar.
                </Text>
              ) : null}
              {item.form.payout ? <Label>Banka ödemesi: genelde bir haftalık hakediştir. Nakit sipariş topladıysan platformun düştüğü tutar burada görünmez.</Label> : null}
              {flagsOf(item).duplicate ? (
                <Text style={{ color: c.bad }}>Bu kayıt zaten eklenmiş görünüyor; “Hepsini kaydet” bunu atlar.</Text>
              ) : flagsOf(item).overlap ? (
                <Text style={{ color: c.bad }}>
                  Bu platformun aynı haftası için hem günlük kazanç hem banka ödemesi var; ikisi birlikte kazancı iki kez sayar. “Hepsini kaydet” bunu
                  atlar, emin isen tek başına kaydet.
                </Text>
              ) : null}
              <DayPicker value={item.form.day} onChange={(day) => setForm(item.key, { day })} />
              {item.form.kind === 'gelir' ? (
                <>
                  <Chips
                    options={data!.platforms.filter((p) => p.active).map((p) => ({ value: p.id, label: p.name, color: p.color }))}
                    value={item.form.platformId}
                    onChange={(platformId) => setForm(item.key, { platformId })}
                  />
                  <Field label="Kazanç" value={item.form.gross} onChangeText={(gross) => setForm(item.key, { gross })} keyboardType="decimal-pad" placeholder="okunamadı" />
                  <Field label="Bahşiş" value={item.form.tips} onChangeText={(tips) => setForm(item.key, { tips })} keyboardType="decimal-pad" placeholder="0" />
                  <Field label="Saat" value={item.form.hours} onChangeText={(hours) => setForm(item.key, { hours })} keyboardType="decimal-pad" placeholder="–" />
                  <Field label="Paket" value={item.form.packages} onChangeText={(packages) => setForm(item.key, { packages })} keyboardType="number-pad" placeholder="–" />
                  {item.form.payout ? null : (
                    <>
                      <Field
                        label="Başlangıç saati"
                        hint="İsteğe bağlı. Örnek: 1830"
                        value={item.form.start}
                        onChangeText={(start) => setForm(item.key, { start })}
                        keyboardType="number-pad"
                        placeholder="–"
                        maxLength={5}
                      />
                      <Field label="İlçe" hint="İsteğe bağlı" value={item.form.area} onChangeText={(area) => setForm(item.key, { area })} placeholder="–" autoCapitalize="words" maxLength={40} />
                    </>
                  )}
                  <Field label="Kilometre" hint="İsteğe bağlı" value={item.form.km} onChangeText={(km) => setForm(item.key, { km })} keyboardType="decimal-pad" placeholder="–" />
                </>
              ) : (
                <>
                  <Chips
                    options={EXPENSE_TYPES.map((t) => ({ value: t, label: EXPENSE_LABELS[t] }))}
                    value={item.form.type}
                    onChange={(type) => setForm(item.key, { type })}
                  />
                  <Field label="Tutar" value={item.form.amount} onChangeText={(amount) => setForm(item.key, { amount })} keyboardType="decimal-pad" placeholder="okunamadı" />
                  {item.form.type === 'yakit' ? (
                    <Field label="Litre" value={item.form.liters} onChangeText={(liters) => setForm(item.key, { liters })} keyboardType="decimal-pad" placeholder="–" />
                  ) : null}
                </>
              )}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Button kind="secondary" title="Atla" onPress={() => update(item.key, { status: 'atlandi' })} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    kind="secondary"
                    title="Kaydet"
                    onPress={async () => {
                      const read = item.form ? readForm(item.form) : null;
                      if (read && !read.ok) Alert.alert(read.problem.title, read.problem.message);
                      else if (await saveOne(item)) await refresh();
                    }}
                  />
                </View>
              </View>
            </>
          ) : null}
        </Card>
      ))}

      {ready.length > 0 ? (
        <Button testID="hepsini-kaydet" title={`Hepsini kaydet (${toSave.length})`} onPress={saveAll} disabled={reading} />
      ) : null}
      {items.length > 0 && ready.length === 0 && !reading ? <Button title="Bitti" onPress={closeForm} /> : null}
      <Label>Okunan rakamları kaydetmeden önce kontrol et. Yanlış okunan alana dokunup düzeltebilirsin.</Label>
    </Screen>
  );
}
