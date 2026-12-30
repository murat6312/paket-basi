import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { INTRO_SETTING } from '@/features/intro';
import { saveRecurring, setPlatformActive, setSetting } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { EXPENSE_LABELS, type ExpenseType } from '@/features/ledger/types';
import { readAmount } from '@/features/ledger/validate';
import { askForReminders, readReminder, REMINDER_SETTING, REMINDERS } from '@/features/reminder';
import { REMINDER_OFF, REMINDER_TIMES, reminderLabel } from '@/features/reminder-plan';
import { openInTap } from '@/features/scan/camera';
import { HOME_SCREEN_FIRST, HomeScreenFirst } from '@/ui/HomeScreenFirst';
import { Body, Button, Card, Chips, Field, Label, Receipt, ReceiptDivider, ReceiptLine, Txt } from '@/ui/kit';
import { ScreenGuide } from '@/ui/ScreenGuide';
import { notify } from '@/ui/notify';
import { useSave } from '@/ui/useSave';
import { useColors } from '@/ui/theme';

const MONTHLY: ExpenseType[] = ['bagkur', 'muhasebeci', 'sigorta', 'telefon'];
const STEPS = 4;

/** What the app does and the few answers it works better with. Every step can be skipped and changed later in settings. */
export default function IntroScreen() {
  const { db, data, now, refresh } = useLedger();
  const { save } = useSave();
  const c = useColors();
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(!HOME_SCREEN_FIRST);
  const [amounts, setAmounts] = useState<Partial<Record<ExpenseType, string>>>({});
  /** Null until one is chosen here; opened again, the choice already made is shown. */
  const [chosen, setReminder] = useState<string | null>(null);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false;
      setStep(step - 1);
      return true;
    });
    return () => sub.remove();
  }, [step]);

  if (!data) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  // Opened again from settings: the monthly payments are already in the ledger and are changed on their own screen.
  const again = data.settings[INTRO_SETTING] === '1' || data.recurring.length > 0;

  if (!started && !again) return <HomeScreenFirst onSkip={() => setStarted(true)} />;

  const reminder = chosen ?? readReminder(data.settings);

  const finish = (then?: '/tara?kaynak=galeri') =>
    save(async () => {
      if (!again) {
        for (const type of MONTHLY) {
          const read = readAmount(amounts[type] ?? '', EXPENSE_LABELS[type], '');
          if (read.ok && read.value > 0) await saveRecurring(db, { type, amount: read.value, startMonth: now.slice(0, 7), endMonth: null, note: null });
        }
      }
      if (chosen != null) {
        await setSetting(db, REMINDER_SETTING, chosen);
        if (chosen !== REMINDER_OFF) await askForReminders();
      }
      await setSetting(db, INTRO_SETTING, '1');
      await refresh();
      router.replace('/');
      if (then) router.push(then);
    });

  const next = () => {
    if (step === 2 && !again) {
      for (const type of MONTHLY) {
        const typed = amounts[type]?.trim();
        const read = typed ? readAmount(typed, EXPENSE_LABELS[type], '') : null;
        if (read && !read.ok) {
          notify(read.problem.title, read.problem.message);
          return;
        }
      }
    }
    setStep(step + 1);
  };

  const heading = (title: string, text: string) => (
    <View style={{ gap: 8 }}>
      <Txt accessibilityRole="header" size={30} w="800" style={{ lineHeight: 37 }}>
        {title}
      </Txt>
      <Txt size={16} color="muted" style={{ lineHeight: 24 }}>
        {text}
      </Txt>
    </View>
  );

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 20, minHeight: 52 }}>
          <View accessible accessibilityLabel={`${STEPS} adımdan ${step + 1}.`} style={{ flexDirection: 'row', gap: 6, flex: 1 }}>
            {Array.from({ length: STEPS }, (_, i) => (
              <View key={i} style={{ height: 6, width: i === step ? 28 : 6, borderRadius: 3, backgroundColor: i <= step ? c.accent : c.line }} />
            ))}
          </View>
          {step < STEPS - 1 ? (
            <Pressable accessibilityRole="button" testID="tanitim-atla" onPress={() => finish()} hitSlop={8} style={{ padding: 8 }}>
              <Txt w="700" color="muted">
                Geç
              </Txt>
            </Pressable>
          ) : null}
        </View>

        <ScrollView contentContainerStyle={{ padding: 20, gap: 20, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          {step === 0 ? (
            <>
              {heading('Platform brütü gösterir, defterin cebine kalanı.', 'Yakıt, bakım ve aylık ödemelerin düşülür; günün ve saatin gerçekten ne bıraktığını görürsün.')}
              <Receipt>
                <Txt size={13} w="700" color="heroMuted">
                  ÖRNEK BİR GÜN
                </Txt>
                <ReceiptLine left="Platform kazancı" right="2.450 TL" />
                <ReceiptLine left="Yakıt" right="− 380 TL" />
                <ReceiptLine left="Bağ-Kur ve muhasebeci payı" right="− 290 TL" />
                <ReceiptDivider />
                <Txt color="heroMuted" w="600">
                  Cebine kalan
                </Txt>
                <Txt size={44} w="800" color="heroText">
                  1.780 TL
                </Txt>
                <Txt color="heroMuted">9 saatte saat başı 198 TL</Txt>
              </Receipt>
              <Label>Hesap açmazsın. Kayıtların telefonunda durur, biz göremeyiz.</Label>
              <Pressable accessibilityRole="link" onPress={() => router.push('/metin?ad=gizlilik')} style={{ minHeight: 48, justifyContent: 'center' }}>
                <Txt size={13} w="700" color="accent">
                  Gizlilik politikasını oku
                </Txt>
              </Pressable>
            </>
          ) : step === 1 ? (
            <>
              {heading('Hangi platformlarda çalışıyorsun?', 'Kayıt eklerken yalnız bunlar listelenir. Listede olmayanı sonra Ayarlar’dan eklersin.')}
              <Card>
                <Chips
                  options={data.platforms.map((p) => ({ value: p.id, label: p.name, color: p.color }))}
                  value={data.platforms.filter((p) => p.active).map((p) => p.id)}
                  onChange={async (id) => {
                    const p = data.platforms.find((x) => x.id === id);
                    if (p?.active && data.platforms.filter((x) => x.active).length === 1) {
                      notify('En az bir platform kalsın', 'Kazançların bir platforma yazılır.');
                      return;
                    }
                    await setPlatformActive(db, id, !p?.active);
                    await refresh();
                  }}
                />
              </Card>
              {REMINDERS ? (
                <Card title="Akşam hatırlatayım mı?">
                  <Chips
                    options={[{ value: REMINDER_OFF, label: 'Hayır' }, ...REMINDER_TIMES.map((t) => ({ value: t, label: reminderLabel(t) }))]}
                    value={reminder}
                    onChange={setReminder}
                  />
                </Card>
              ) : null}
            </>
          ) : step === 2 ? (
            <>
              {heading('Her ay ne ödüyorsun?', 'Bir kez yaz, her güne payı kendiliğinden düşülsün. Bilmediğini boş bırak.')}
              {again ? (
                <Card>
                  <Body>Aylık ödemelerini Ayarlar › Aylık ödemeler ekranından değiştirebilirsin.</Body>
                </Card>
              ) : (
                <Card>
                  {MONTHLY.map((type) => (
                    <Field
                      key={type}
                      label={EXPENSE_LABELS[type]}
                      hint="Aylık tutar"
                      value={amounts[type] ?? ''}
                      onChangeText={(text) => setAmounts({ ...amounts, [type]: text })}
                      keyboardType="decimal-pad"
                      placeholder="0"
                    />
                  ))}
                </Card>
              )}
            </>
          ) : (
            <>
              {heading('Yazma, ekran görüntüsünü seç.', 'Uygulama rakamları okur, sen kontrol edip kaydedersin.')}
              <Card>
                <ScreenGuide />
              </Card>
            </>
          )}
        </ScrollView>

        <View style={{ padding: 20, paddingTop: 8, gap: 10 }}>
          {step < STEPS - 1 ? (
            <Button testID="tanitim-devam" title="Devam" onPress={next} />
          ) : (
            <>
              <Button
                testID="tanitim-ekle"
                icon="foto"
                title="İlk görüntümü ekle"
                onPress={() => {
                  openInTap('galeri');
                  finish('/tara?kaynak=galeri');
                }}
              />
              <Button testID="tanitim-bitir" kind="secondary" title="Sonra eklerim" onPress={() => finish()} />
            </>
          )}
          {step === 0 && !again ? (
            <Button kind="secondary" title="Yedeğim var, geri yükle" onPress={() => router.push('/yedek')} />
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
