import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Alert } from '@/device/alert';
import { areaKey, cleanArea, recentAreas } from '@/features/ledger/areas';
import { deleteRow, saveWorkEntry, type LedgerData } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { isDaily, type WorkEntry } from '@/features/ledger/types';
import { readDay, readWork } from '@/features/ledger/validate';
import { askForReview } from '@/features/review';
import { type Day, formatClock } from '@/lib/dates';
import { decimalToInput, formatMinutes, kurusToInput } from '@/lib/money';
import { DayPicker } from '@/ui/DayPicker';
import { Button, Card, Chips, closeForm, Field, ListRow, Screen } from '@/ui/kit';
import { notify } from '@/ui/notify';
import { useLeaveGuard } from '@/ui/useLeaveGuard';
import { useSave } from '@/ui/useSave';
import { useSaved } from '@/ui/useSaved';

export default function WorkEntryScreen() {
  const { id, gun } = useLocalSearchParams<{ id?: string; gun?: string }>();
  const { data } = useLedger();
  // The form starts from the saved data, so it waits for it (a link can open this screen before it is loaded).
  if (!data) return <Screen edges={[]}>{null}</Screen>;
  return <WorkEntryForm key={id ?? 'yeni'} id={id} startDay={gun} data={data} />;
}

function WorkEntryForm({ id, startDay, data }: { id?: string; startDay?: Day; data: LedgerData }) {
  const { db, now, refresh } = useLedger();
  const { saving, save } = useSave();
  const saved = useSaved();
  const existing = data.entries.find((e) => String(e.id) === id);
  // New entries start from the last entry's platform, hours, district and start time: most days look alike.
  // The suggested values are marked on the form, so a different day's district is not saved unnoticed.
  const last = existing ? undefined : data.entries[0];
  const base = existing ?? last;

  const [day, setDay] = useState<Day>(existing?.day ?? startDay ?? now);
  // A second entry on a day gets no hours by itself: the usual shift, added once more, made days of 15 and 22 hours.
  const dayMinutes = data.entries.reduce((sum, e) => (e.day === day && e !== existing ? sum + (e.minutes ?? 0) : sum), 0);
  const suggested = {
    hours: last?.minutes && dayMinutes === 0 ? decimalToInput(Math.round((last.minutes / 60) * 100) / 100) : '',
    start: last?.startMinute != null && dayMinutes === 0 ? formatClock(last.startMinute) : '',
    area: last?.area ?? '',
  };

  const [platformId, setPlatformId] = useState<number | null>(base?.platformId ?? data.platforms[0]?.id ?? null);
  const [gross, setGross] = useState(kurusToInput(existing?.gross));
  const [tips, setTips] = useState(existing?.tips ? kurusToInput(existing.tips) : '');
  const [packages, setPackages] = useState(existing?.packages ? String(existing.packages) : '');
  // Null until something is typed: the suggestion then follows the chosen day.
  const [typedHours, setHours] = useState(existing ? (existing.minutes ? decimalToInput(Math.round((existing.minutes / 60) * 100) / 100) : '') : null);
  const [typedStart, setStart] = useState(existing ? (existing.startMinute != null ? formatClock(existing.startMinute) : '') : null);
  const hours = typedHours ?? suggested.hours;
  const start = typedStart ?? suggested.start;
  const [area, setArea] = useState(existing ? (existing.area ?? '') : suggested.area);
  const [km, setKm] = useState(decimalToInput(existing?.km));
  const [note, setNote] = useState(existing?.note ?? '');
  const [more, setMore] = useState(existing != null);

  const typed = [gross, tips, packages, typedHours, typedStart, area, km, note, platformId, day].join('|');
  const [first] = useState(typed);
  const allowLeaving = useLeaveGuard(existing ? typed !== first : [gross, tips, packages, km, note].some(Boolean));

  const fromLast = (value: string, key: keyof typeof suggested) => !existing && value !== '' && value === suggested[key];

  const submit = () => {
    const when = readDay(day);
    if (!when.ok) {
      notify(when.problem.title, when.problem.message);
      return;
    }
    const read = readWork({ gross, tips, packages, hours, start, km }, { multiDay: existing != null && !isDaily(existing) });
    if (!read.ok) {
      notify(read.problem.title, read.problem.message);
      return;
    }
    save(async () => {
      const savedId = await saveWorkEntry(
        db,
        {
          day,
          platformId,
          ...read.value,
          area: cleanArea(area),
          note: note.trim() || null,
          source: existing?.source ?? 'elle',
        },
        existing?.id,
      );
      await refresh();
      allowLeaving();
      closeForm();
      if (existing) saved('Kazanç değiştirildi', () => saveWorkEntry(db, existing, existing.id));
      else saved('Kazanç kaydedildi', () => deleteRow(db, 'work_entry', savedId));
      askForReview(db);
    });
  };

  const remove = (r: WorkEntry) =>
    Alert.alert('Kaydı sil', 'Bu kazanç kaydı silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () =>
          save(async () => {
            await deleteRow(db, 'work_entry', r.id);
            await refresh();
            allowLeaving();
            closeForm();
            saved('Kazanç silindi', () => saveWorkEntry(db, r));
          }),
      },
    ]);

  const areas = recentAreas(data.entries);
  const pickedArea = areas.find((a) => areaKey(a) === areaKey(area)) ?? null;

  // Not asked at first: the amount and the button fit on one screen. Values taken over from the last entry are named here.
  const details = [start && `Başlangıç ${start}`, area, km && `${km} km`, note].filter(Boolean).join(' · ');
  return (
    <Screen edges={[]} footer={<Button testID="kaydet" title="Kaydet" disabled={saving} onPress={submit} />}>
      <Card>
        <DayPicker value={day} onChange={setDay} />
      </Card>
      <Card title="Platform">
        <Chips
          options={data.platforms.filter((p) => p.active || p.id === platformId).map((p) => ({ value: p.id, label: p.name, color: p.color }))}
          value={platformId}
          onChange={setPlatformId}
        />
      </Card>
      <Card>
        <Field label="Kazanç" hint="Platformun ödediği, bahşiş hariç" value={gross} onChangeText={setGross} keyboardType="decimal-pad" placeholder="0" autoFocus={!existing} />
        <Field label="Bahşiş" value={tips} onChangeText={setTips} keyboardType="decimal-pad" placeholder="0" />
        <Field
          label="Çalışılan saat"
          hint={
            fromLast(hours, 'hours')
              ? 'Son kayıttaki süre; farklıysa değiştir'
              : dayMinutes > 0
                ? `Bu gün için ${formatMinutes(dayMinutes)} yazılı; ayrıca çalıştıysan gir`
                : 'Örnek: 8,5'
          }
          suggested={fromLast(hours, 'hours')}
          value={hours}
          onChangeText={setHours}
          keyboardType="decimal-pad"
          placeholder="0"
        />
        <Field label="Paket" value={packages} onChangeText={setPackages} keyboardType="number-pad" placeholder="0" />
        {more ? null : <ListRow title="Ayrıntı ekle" sub={details || 'Başlangıç saati, ilçe, kilometre, not'} onPress={() => setMore(true)} />}
        {more ? (
          <>
            <Field
              label="Başlangıç saati"
              hint={fromLast(start, 'start') ? 'Son kayıttaki saat; farklıysa değiştir' : 'İsteğe bağlı. Örnek: 1830'}
              suggested={fromLast(start, 'start')}
              value={start}
              onChangeText={setStart}
              keyboardType="number-pad"
              placeholder="–"
              maxLength={5}
            />
            <Field label="Kilometre" hint="İsteğe bağlı. Örnek: 85 ya da 1.250" value={km} onChangeText={setKm} keyboardType="decimal-pad" placeholder="–" />
            <Field label="Not" value={note} onChangeText={setNote} placeholder="–" />
          </>
        ) : null}
      </Card>
      {more ? (
        <Card title="Çalıştığın ilçe">
          {areas.length > 0 ? <Chips options={areas.map((a) => ({ value: a, label: a }))} value={pickedArea} onChange={setArea} /> : null}
          <Field
            label="İlçe"
            hint={fromLast(area, 'area') ? 'Son kayıttaki ilçe; başka yerdeysen değiştir' : 'İsteğe bağlı'}
            suggested={fromLast(area, 'area')}
            value={area}
            onChangeText={setArea}
            placeholder="–"
            autoCapitalize="words"
            maxLength={40}
          />
        </Card>
      ) : null}
      {existing ? <Button kind="danger" title="Sil" disabled={saving} onPress={() => remove(existing)} /> : null}
    </Screen>
  );
}
