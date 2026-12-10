import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { deleteRow, saveWorkEntry } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { type Day, today } from '@/lib/dates';
import { kurusToInput, parseDecimal, parseKurus } from '@/lib/money';
import { DayPicker } from '@/ui/DayPicker';
import { Button, Card, Chips, Field, Label, Screen } from '@/ui/kit';

export default function WorkEntryScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { db, data, refresh } = useLedger();
  const existing = data?.entries.find((e) => String(e.id) === id);
  // New entries start from the last entry's platform and hours: most days look alike.
  const last = data?.entries[0];
  const base = existing ?? last;

  const [day, setDay] = useState<Day>(existing?.day ?? today());
  const [platformId, setPlatformId] = useState<number | null>(base?.platformId ?? data?.platforms[0]?.id ?? null);
  const [gross, setGross] = useState(kurusToInput(existing?.gross));
  const [tips, setTips] = useState(existing?.tips ? kurusToInput(existing.tips) : '');
  const [packages, setPackages] = useState(existing?.packages ? String(existing.packages) : '');
  const [hours, setHours] = useState(base?.minutes ? String(Math.round((base.minutes / 60) * 100) / 100).replace('.', ',') : '');
  const [km, setKm] = useState(existing?.km != null ? String(existing.km) : '');
  const [note, setNote] = useState(existing?.note ?? '');

  if (!data) return <Screen edges={[]}>{null}</Screen>;

  const save = async () => {
    const grossK = parseKurus(gross);
    if (grossK == null) {
      Alert.alert('Kazanç eksik', 'Platformun ödediği tutarı yaz.');
      return;
    }
    await saveWorkEntry(
      db,
      {
        day,
        platformId,
        gross: grossK,
        tips: parseKurus(tips) ?? 0,
        packages: Number.parseInt(packages, 10) || 0,
        minutes: Math.round((parseDecimal(hours) ?? 0) * 60),
        km: parseDecimal(km),
        note: note.trim() || null,
        source: existing?.source ?? 'elle',
      },
      existing?.id,
    );
    await refresh();
    router.back();
  };

  const remove = () =>
    Alert.alert('Kaydı sil', 'Bu kazanç kaydı silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          await deleteRow(db, 'work_entry', existing!.id);
          await refresh();
          router.back();
        },
      },
    ]);

  return (
    <Screen edges={[]}>
      <Card>
        <DayPicker value={day} onChange={setDay} />
      </Card>
      <Card>
        <Label>Platform</Label>
        <Chips
          options={data.platforms.filter((p) => p.active || p.id === platformId).map((p) => ({ value: p.id, label: p.name, color: p.color }))}
          value={platformId}
          onChange={setPlatformId}
        />
      </Card>
      <Card>
        <Field label="Kazanç" hint="Platformun ödediği, bahşiş hariç" value={gross} onChangeText={setGross} keyboardType="decimal-pad" placeholder="0" autoFocus={!existing} />
        <Field label="Bahşiş" value={tips} onChangeText={setTips} keyboardType="decimal-pad" placeholder="0" />
        <Field label="Çalışılan saat" hint="Örnek: 8,5" value={hours} onChangeText={setHours} keyboardType="decimal-pad" placeholder="0" />
        <Field label="Paket" value={packages} onChangeText={setPackages} keyboardType="number-pad" placeholder="0" />
        <Field label="Kilometre" hint="İsteğe bağlı" value={km} onChangeText={setKm} keyboardType="decimal-pad" placeholder="–" />
        <Field label="Not" value={note} onChangeText={setNote} placeholder="–" />
      </Card>
      <Button testID="kaydet" title="Kaydet" onPress={save} />
      {existing ? <Button kind="danger" title="Sil" onPress={remove} /> : null}
    </Screen>
  );
}
