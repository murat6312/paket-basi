import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';

import { saveExpense, saveWorkEntry } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { EXPENSE_LABELS, EXPENSE_TYPES } from '@/features/ledger/types';
import { type DraftForm, fromForm, isDuplicate, toForm } from '@/features/scan/draft';
import { dayFromPhoto, parseScan } from '@/features/scan/parse';
import { today } from '@/lib/dates';
import { DayPicker } from '@/ui/DayPicker';
import { Body, Button, Card, Chips, Field, Label, Screen, Segmented } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import TextReader from '../../modules/text-reader';

type Item = { uri: string; status: 'okunuyor' | 'hazir' | 'hata' | 'kaydedildi' | 'atlandi'; form?: DraftForm; duplicate?: boolean };

export default function ScanScreen() {
  const { kaynak } = useLocalSearchParams<{ kaynak?: 'galeri' | 'kamera' }>();
  const { db, data, refresh } = useLedger();
  const c = useColors();
  const [items, setItems] = useState<Item[]>([]);
  const started = useRef(false);

  const update = (uri: string, patch: Partial<Item>) => setItems((list) => list.map((i) => (i.uri === uri ? { ...i, ...patch } : i)));
  const setForm = (uri: string, patch: Partial<DraftForm>) =>
    setItems((list) => list.map((i) => (i.uri === uri && i.form ? { ...i, form: { ...i.form, ...patch } } : i)));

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
    setItems((list) => [...list, ...fresh.map((a) => ({ uri: a.uri, status: 'okunuyor' as const }))]);
    const defaultPlatform = data.entries[0]?.platformId ?? data.platforms.find((p) => p.active)?.id ?? null;
    for (const asset of fresh) {
      try {
        const ocr = await TextReader.recognize(asset.uri);
        const photoDay = dayFromPhoto(asset.fileName, asset.exif?.DateTimeOriginal ?? asset.exif?.DateTime) ?? today();
        const form = toForm(parseScan(ocr, photoDay), data, defaultPlatform);
        const saveable = fromForm(form);
        update(asset.uri, { status: 'hazir', form, duplicate: saveable ? isDuplicate(saveable, data) : false });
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
    update(item.uri, { status: 'kaydedildi' });
    return true;
  };

  const ready = items.filter((i) => i.status === 'hazir');
  const reading = items.some((i) => i.status === 'okunuyor');

  const saveAll = async () => {
    const toSave = ready.filter((i) => !i.duplicate);
    let missing = 0;
    for (const i of toSave) if (!(await saveOne(i))) missing++;
    await refresh();
    if (missing > 0) {
      Alert.alert('Tutarı okunamayanlar var', `${missing} kartta tutar boş. Yazıp tek tek kaydedebilirsin.`);
    } else if (ready.length === toSave.length) {
      router.back();
    }
  };

  return (
    <Screen edges={[]}>
      {items.length === 0 ? (
        <Card>
          <Body>
            Platform uygulamasındaki kazanç ekranının ekran görüntüsünü ya da yakıt, bakım fişinin fotoğrafını seç. Yazılar telefonunda okunur;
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
        <Card key={item.uri} style={item.status === 'kaydedildi' || item.status === 'atlandi' ? { opacity: 0.5 } : undefined}>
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
                  onChange={(kind) => setForm(item.uri, kind === 'gelir' && !item.form!.gross ? { kind, gross: item.form!.amount } : { kind })}
                />
              ) : null}
            </View>
          </View>

          {item.status === 'hazir' && item.form ? (
            <>
              {item.duplicate ? (
                <Text style={{ color: c.bad }}>Bu kayıt zaten eklenmiş görünüyor; “Hepsini kaydet” bunu atlar.</Text>
              ) : null}
              <DayPicker value={item.form.day} onChange={(day) => setForm(item.uri, { day })} />
              {item.form.kind === 'gelir' ? (
                <>
                  <Chips
                    options={data!.platforms.filter((p) => p.active).map((p) => ({ value: p.id, label: p.name, color: p.color }))}
                    value={item.form.platformId}
                    onChange={(platformId) => setForm(item.uri, { platformId })}
                  />
                  <Field label="Kazanç" value={item.form.gross} onChangeText={(gross) => setForm(item.uri, { gross })} keyboardType="decimal-pad" placeholder="okunamadı" />
                  <Field label="Bahşiş" value={item.form.tips} onChangeText={(tips) => setForm(item.uri, { tips })} keyboardType="decimal-pad" placeholder="0" />
                  <Field label="Saat" value={item.form.hours} onChangeText={(hours) => setForm(item.uri, { hours })} keyboardType="decimal-pad" placeholder="–" />
                  <Field label="Paket" value={item.form.packages} onChangeText={(packages) => setForm(item.uri, { packages })} keyboardType="number-pad" placeholder="–" />
                </>
              ) : (
                <>
                  <Chips
                    options={EXPENSE_TYPES.map((t) => ({ value: t, label: EXPENSE_LABELS[t] }))}
                    value={item.form.type}
                    onChange={(type) => setForm(item.uri, { type })}
                  />
                  <Field label="Tutar" value={item.form.amount} onChangeText={(amount) => setForm(item.uri, { amount })} keyboardType="decimal-pad" placeholder="okunamadı" />
                  {item.form.type === 'yakit' ? (
                    <Field label="Litre" value={item.form.liters} onChangeText={(liters) => setForm(item.uri, { liters })} keyboardType="decimal-pad" placeholder="–" />
                  ) : null}
                </>
              )}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Button kind="secondary" title="Atla" onPress={() => update(item.uri, { status: 'atlandi' })} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    kind="secondary"
                    title="Kaydet"
                    onPress={async () => {
                      if (!(await saveOne(item))) Alert.alert('Tutar eksik', 'Kaydetmeden önce tutarı yaz.');
                      else await refresh();
                    }}
                  />
                </View>
              </View>
            </>
          ) : null}
        </Card>
      ))}

      {ready.length > 0 ? (
        <Button testID="hepsini-kaydet" title={`Hepsini kaydet (${ready.filter((i) => !i.duplicate).length})`} onPress={saveAll} disabled={reading} />
      ) : null}
      {items.length > 0 && ready.length === 0 && !reading ? <Button title="Bitti" onPress={() => router.back()} /> : null}
      <Label>Okunan rakamları kaydetmeden önce kontrol et. Yanlış okunan alana dokunup düzeltebilirsin.</Label>
    </Screen>
  );
}
