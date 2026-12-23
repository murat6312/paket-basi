import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { type LedgerData, saveExpense, saveWorkEntry } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { EXPENSE_LABELS, EXPENSE_TYPES } from '@/features/ledger/types';
import { askForReview } from '@/features/review';
import { addPhotos, addScan, allHours, type Batch, type CardItem, EMPTY_BATCH, type Photo } from '@/features/scan/batch';
import { batchFlags, compareWeek, type DraftForm, fromForm, type HoursPlan, planHours, readForm, withHours } from '@/features/scan/draft';
import { dayFromPhoto } from '@/features/scan/parse';
import { scanPhoto } from '@/features/scan/statement';
import { formatDayName, formatDayShort, today } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { DayPicker } from '@/ui/DayPicker';
import { Icon, IconDisc } from '@/ui/icons';
import { Button, Card, Chips, closeForm, Field, Label, Notice, Screen, Segmented, Txt } from '@/ui/kit';
import { PlatformDisc } from '@/ui/PlatformDisc';
import { ScreenGuide } from '@/ui/ScreenGuide';
import { notify } from '@/ui/notify';
import { useColors } from '@/ui/theme';
import TextReader from '../../modules/text-reader';

export default function ScanScreen() {
  const { kaynak } = useLocalSearchParams<{ kaynak?: 'galeri' | 'kamera' }>();
  const { db, data, refresh } = useLedger();
  const [batch, setBatch] = useState<Batch>(EMPTY_BATCH);
  const [guide, setGuide] = useState(false);
  const [saving, setSaving] = useState(false);
  const started = useRef(false);

  const updateCard = (key: string, patch: Partial<CardItem>) =>
    setBatch((b) => ({ ...b, cards: b.cards.map((x) => (x.key === key ? { ...x, ...patch } : x)) }));
  const setForm = (key: string, patch: Partial<DraftForm>) =>
    setBatch((b) => ({ ...b, cards: b.cards.map((x) => (x.key === key ? { ...x, form: { ...x.form, ...patch } } : x)) }));

  const pick = async (from: 'galeri' | 'kamera') => {
    if (!data) return;
    let result: ImagePicker.ImagePickerResult;
    if (from === 'kamera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        notify('Kamera izni gerekli', 'Fişin fotoğrafını çekmek için kamera iznini ver ya da galeriden seç.');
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

    const fresh = result.assets.filter((a) => !batch.photos.some((p) => p.uri === a.uri));
    setBatch((b) => addPhotos(b, fresh.map((a) => a.uri)));
    const defaultPlatform = data.entries[0]?.platformId ?? data.platforms.find((p) => p.active)?.id ?? null;
    // The district is not on most screenshots: start from the last one used, shown on the card so it can be corrected.
    const defaultArea = data.entries.find((e) => e.area)?.area ?? null;
    for (const asset of fresh) {
      try {
        const ocr = await TextReader.recognize(asset.uri);
        const photoDay = dayFromPhoto(asset.fileName, asset.exif?.DateTimeOriginal ?? asset.exif?.DateTime) ?? today();
        // Development builds log what was read, to turn real photos into parser test cases.
        if (__DEV__) console.log(`OCR_JSON ${JSON.stringify(ocr)}`);
        const scan = scanPhoto(ocr, photoDay);
        setBatch((b) => addScan(b, asset.uri, scan, data, defaultPlatform, defaultArea));
      } catch {
        setBatch((b) => ({ ...b, photos: b.photos.map((p) => (p.uri === asset.uri ? { ...p, status: 'hata' } : p)) }));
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

  if (!data) return <Screen edges={[]}>{null}</Screen>;

  const reading = batch.photos.some((p) => p.status === 'okunuyor');
  const ready = batch.cards.filter((x) => x.status === 'hazir');
  const forms = ready.map((x) => x.form);
  // Checked on every change: against the ledger and against the other cards of this batch.
  const saveables = forms.map(fromForm);
  const flags = batchFlags(saveables, data);
  const checks = ready.map((x) => {
    const n = ready.indexOf(x);
    const week = compareWeek(x.form, forms, data);
    // "Save all" leaves duplicates, double counts, and unsure cards until the courier has typed an amount.
    const save = !flags[n].duplicate && !flags[n].overlap && !(x.form.unsure && saveables[n] == null);
    return { ...flags[n], week, save };
  });
  const toSave = ready.filter((_, n) => checks[n].save);
  // Hours from a shift history that go to entries saved earlier.
  const hours = planHours(forms, allHours(batch), data);
  const hoursToSave = hours.filter((h) => h.target === 'kayit');
  const saveCount = toSave.length + hoursToSave.length;
  const anySaved = batch.cards.some((x) => x.status === 'kaydedildi');

  /** Saves the cards whose fields can be read and returns how many could not. The list changes once, when all are in. */
  const save = async (items: CardItem[], late: typeof hoursToSave): Promise<number> => {
    setSaving(true);
    try {
      const done: string[] = [];
      for (const item of items) {
        const s = fromForm(item.form);
        if (!s) continue;
        if (s.kind === 'gelir') await saveWorkEntry(db, s.entry, item.form.replaces?.id);
        else await saveExpense(db, s.expense);
        done.push(item.key);
      }
      for (const h of late) await saveWorkEntry(db, withHours(h.entry, h.hours, data), h.entry.id);
      await refresh();
      setBatch((b) => ({ ...b, cards: b.cards.map((x) => (done.includes(x.key) ? { ...x, status: 'kaydedildi', open: false } : x)) }));
      return items.length - done.length;
    } finally {
      setSaving(false);
    }
  };

  const saveAll = async () => {
    const missing = await save(toSave, hoursToSave);
    if (missing > 0) {
      notify('Eksik ya da okunamayan alan var', `${missing} kartta tutar boş ya da bir alan okunamadı. Düzeltip tek tek kaydedebilirsin.`);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // A week's total that only confirms its days leaves nothing to do.
    if (ready.every((x, n) => checks[n].save || checks[n].week?.ok)) {
      closeForm();
      askForReview(db, data);
    }
  };

  const cardView = (item: CardItem) => {
    const n = ready.indexOf(item);
    return (
      <EntryCard
        key={item.key}
        item={item}
        data={data}
        check={n < 0 ? null : checks[n]}
        onForm={(patch) => setForm(item.key, patch)}
        onOpen={() => updateCard(item.key, { open: !item.open })}
        onSkip={() => updateCard(item.key, { status: 'atlandi', open: false })}
        onSave={() => {
          if (saving) return;
          const read = readForm(item.form);
          if (read.ok) save([item], []);
          else notify(read.problem.title, read.problem.message);
        }}
      />
    );
  };

  return (
    <Screen edges={[]}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button kind="secondary" icon="foto" title="Galeriden seç" onPress={() => pick('galeri')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button kind="secondary" icon="kamera" title="Fotoğraf çek" onPress={() => pick('kamera')} />
        </View>
      </View>

      {batch.photos.length === 0 || guide ? (
        <Card title="Hangi ekranları eklemeliyim?">
          <ScreenGuide />
          <Label>Yazılar telefonunda okunur; fotoğraf hiçbir yere gönderilmez.</Label>
        </Card>
      ) : null}

      {batch.photos.map((photo) => (
        <View key={photo.uri} style={{ gap: 10 }}>
          <PhotoHeader photo={photo} count={batch.cards.filter((x) => x.uri === photo.uri).length} onGuide={guide ? undefined : () => setGuide(true)} />
          {photo.hours.map((h) => {
            const plan = hours.find((p) => p.hours === h);
            return plan ? <HoursRow key={`${h.day}`} plan={plan} /> : null;
          })}
          {batch.cards.filter((x) => x.uri === photo.uri).map(cardView)}
        </View>
      ))}

      {saveCount > 0 ? <Button testID="hepsini-kaydet" title={`Hepsini kaydet (${saveCount})`} onPress={saveAll} disabled={reading || saving} /> : null}
      {batch.photos.length > 0 && saveCount === 0 && !reading ? (
        <Button kind={anySaved ? 'primary' : 'secondary'} title="Bitti" onPress={closeForm} />
      ) : null}
      {ready.length > 0 ? <Label>Okunan rakamları kaydetmeden önce kontrol et. Yanlış okunanı “Düzelt” ile değiştirebilirsin.</Label> : null}
    </Screen>
  );
}

function PhotoHeader({ photo, count, onGuide }: { photo: Photo; count: number; onGuide?: () => void }) {
  const c = useColors();
  const title =
    photo.status === 'okunuyor'
      ? 'Okunuyor…'
      : photo.status === 'hata'
        ? 'Bu görüntü okunamadı'
        : photo.info
          ? 'Kaydedilecek bir şey yok'
          : photo.hours.length > 0
            ? 'Çalışma saatleri okundu'
            : count > 1
              ? `${count} kayıt okundu`
              : count === 1
                ? 'Okundu'
                : 'Yeni kayıt yok';
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingTop: 6 }}>
      <Image source={{ uri: photo.uri }} style={{ width: 48, height: 72, borderRadius: 10, backgroundColor: c.line }} contentFit="cover" contentPosition="top" accessibilityLabel="Seçtiğin görüntü" />
      <View style={{ flex: 1, gap: 4, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {photo.status === 'okunuyor' ? <ActivityIndicator size="small" color={c.accent} /> : null}
          <Txt w="700">{title}</Txt>
        </View>
        {photo.notes.map((note) => (
          <Label key={note}>{note}</Label>
        ))}
        {photo.info && onGuide ? (
          <Pressable accessibilityRole="button" onPress={onGuide} hitSlop={8}>
            <Txt size={14} w="700" color="accent">
              Hangi ekranları eklemeliyim?
            </Txt>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** What happens to the hours of one day from a shift history. */
function HoursRow({ plan }: { plan: HoursPlan }) {
  const { day, minutes, startMinute } = plan.hours;
  const text = {
    kart: 'O günün kazanç kartına yazıldı.',
    kayit: 'Defterindeki kazanç kaydına eklenecek.',
    var: 'Defterindeki kayıtta süre zaten yazılı.',
    bekliyor: 'Bu günün kazancı yok. Menü › Ödemeler ekranının görüntüsünü de ekle; süre kendiliğinden yazılır.',
  }[plan.target];
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconDisc name="saat" />
        <View style={{ flex: 1 }}>
          <Txt w="700">{`${formatDayName(day)} · ${formatMinutes(minutes)}`}</Txt>
          <Txt size={13} color="muted">
            {startMinute == null ? text : `Başlangıç ${String(Math.floor(startMinute / 60)).padStart(2, '0')}:${String(startMinute % 60).padStart(2, '0')}. ${text}`}
          </Txt>
        </View>
      </View>
    </Card>
  );
}

type Check = { duplicate: boolean; overlap: boolean; week: { ok: boolean; text: string } | null };

function EntryCard({
  item,
  data,
  check,
  onForm,
  onOpen,
  onSkip,
  onSave,
}: {
  item: CardItem;
  data: LedgerData;
  /** Null once the card is saved or skipped. */
  check: Check | null;
  onForm: (patch: Partial<DraftForm>) => void;
  onOpen: () => void;
  onSkip: () => void;
  onSave: () => void;
}) {
  const c = useColors();
  const f = item.form;
  const income = f.kind === 'gelir';
  const multiDay = f.payout || f.week != null;
  const platform = data.platforms.find((p) => p.id === f.platformId);
  const saved = fromForm(f);
  const amount = saved == null ? 'Tutar yok' : saved.kind === 'gelir' ? `+${formatTL(saved.entry.gross + saved.entry.tips, true)}` : `−${formatTL(saved.expense.amount, true)}`;
  const details =
    saved?.kind === 'gelir'
      ? [
          saved.entry.packages ? `${saved.entry.packages} paket` : null,
          saved.entry.minutes ? formatMinutes(saved.entry.minutes) : null,
          saved.entry.tips ? `${formatTL(saved.entry.tips)} bahşiş` : null,
          saved.entry.area,
        ]
      : [saved?.expense.liters ? `${saved.expense.liters.toLocaleString('tr-TR')} litre` : null];
  const when = f.week ? `${formatDayShort(f.week.start)} – ${formatDayShort(f.week.end)} haftası` : formatDayName(f.day);

  return (
    <Card style={check ? undefined : { opacity: 0.55 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {income ? <PlatformDisc platform={platform} /> : <IconDisc name={f.type} />}
        <View style={{ flex: 1 }}>
          <Txt w="700">{when}</Txt>
          <Txt size={13} color="muted">
            {[income ? (platform?.name ?? 'Platform yok') : EXPENSE_LABELS[f.type], ...details].filter(Boolean).join(' · ')}
          </Txt>
        </View>
        <Txt size={17} w="800" color={saved == null ? 'bad' : income ? 'good' : 'text'}>
          {amount}
        </Txt>
      </View>

      {check == null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {item.status === 'kaydedildi' ? <Icon name="tamam" size={18} color={c.good} /> : null}
          <Txt size={13} w="700" color="muted">
            {item.status === 'kaydedildi' ? 'Kaydedildi' : 'Atlandı'}
          </Txt>
        </View>
      ) : (
        <>
          {f.unsure ? (
            <Notice>
              Bu görüntüde kazanç ya da masraf tutarı bulamadım. Yanlış görüntüyse Atla; değilse tutarı kendin yaz. Tutarı yazana kadar “Hepsini
              kaydet” bunu atlar.
            </Notice>
          ) : null}
          {f.dayGuessed ? <Notice>{`Günün numarası net değil; haftanın gününe bakarak ${formatDayName(f.day)} yazdım. Kontrol et.`}</Notice> : null}
          {f.replaces ? (
            <Notice tone="bilgi">{`Defterindeki kaydı günceller: ${formatTL(f.replaces.gross + f.replaces.tips, true)} yerine bu tutar yazılır.`}</Notice>
          ) : null}
          {f.payout ? (
            <Notice tone="bilgi">Banka ödemesi: genelde bir haftalık hakediştir. Nakit sipariş topladıysan platformun düştüğü tutar burada görünmez.</Notice>
          ) : null}
          {check.week ? (
            <Notice tone={check.week.ok ? 'tamam' : 'uyari'}>{check.week.text}</Notice>
          ) : check.duplicate ? (
            <Notice>Bu kayıt zaten eklenmiş görünüyor; “Hepsini kaydet” bunu atlar.</Notice>
          ) : check.overlap ? (
            <Notice>
              Bu platformun aynı haftası için hem günlük kazanç hem toplu tutar var; ikisi birlikte kazancı iki kez sayar. “Hepsini kaydet” bunu
              atlar, emin isen tek başına kaydet.
            </Notice>
          ) : f.week ? (
            <Notice tone="bilgi">Bu bir haftanın toplamı. Günleri tek tek görmek istersen bunun yerine Ödemeler listesinin görüntüsünü ekle.</Notice>
          ) : null}

          {item.open ? (
            <>
              <Segmented
                options={[
                  { value: 'gelir', label: 'Kazanç' },
                  { value: 'masraf', label: 'Masraf' },
                ]}
                value={f.kind}
                onChange={(kind) => onForm(kind === 'gelir' && !f.gross ? { kind, gross: f.amount } : { kind })}
              />
              <DayPicker value={f.day} onChange={(day) => onForm({ day, dayGuessed: false })} />
              {income ? (
                <>
                  <Chips
                    options={data.platforms.filter((p) => p.active || p.id === f.platformId).map((p) => ({ value: p.id, label: p.name, color: p.color }))}
                    value={f.platformId}
                    onChange={(platformId) => onForm({ platformId })}
                  />
                  <Field label="Kazanç" value={f.gross} onChangeText={(gross) => onForm({ gross })} keyboardType="decimal-pad" placeholder="okunamadı" />
                  <Field label="Bahşiş" value={f.tips} onChangeText={(tips) => onForm({ tips })} keyboardType="decimal-pad" placeholder="0" />
                  <Field label="Saat" value={f.hours} onChangeText={(hours) => onForm({ hours })} keyboardType="decimal-pad" placeholder="–" />
                  <Field label="Paket" value={f.packages} onChangeText={(packages) => onForm({ packages })} keyboardType="number-pad" placeholder="–" />
                  {multiDay ? null : (
                    <>
                      <Field
                        label="Başlangıç saati"
                        hint="İsteğe bağlı. Örnek: 1830"
                        value={f.start}
                        onChangeText={(start) => onForm({ start })}
                        keyboardType="number-pad"
                        placeholder="–"
                        maxLength={5}
                      />
                      <Field label="İlçe" hint="İsteğe bağlı" value={f.area} onChangeText={(area) => onForm({ area })} placeholder="–" autoCapitalize="words" maxLength={40} />
                    </>
                  )}
                  <Field label="Kilometre" hint="İsteğe bağlı" value={f.km} onChangeText={(km) => onForm({ km })} keyboardType="decimal-pad" placeholder="–" />
                </>
              ) : (
                <>
                  <Chips options={EXPENSE_TYPES.map((t) => ({ value: t, label: EXPENSE_LABELS[t] }))} value={f.type} onChange={(type) => onForm({ type })} />
                  <Field label="Tutar" value={f.amount} onChangeText={(value) => onForm({ amount: value })} keyboardType="decimal-pad" placeholder="okunamadı" />
                  {f.type === 'yakit' ? (
                    <Field label="Litre" value={f.liters} onChangeText={(liters) => onForm({ liters })} keyboardType="decimal-pad" placeholder="–" />
                  ) : null}
                </>
              )}
            </>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 4, justifyContent: 'flex-end' }}>
            <TextButton title="Atla" onPress={onSkip} />
            <TextButton title={item.open ? 'Kapat' : 'Düzelt'} onPress={onOpen} />
            <TextButton title="Kaydet" strong onPress={onSave} />
          </View>
        </>
      )}
    </Card>
  );
}

function TextButton({ title, strong, onPress }: { title: string; strong?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, opacity: pressed ? 0.6 : 1 })}
    >
      <Txt w="700" color={strong ? 'accent' : 'muted'}>
        {title}
      </Txt>
    </Pressable>
  );
}
