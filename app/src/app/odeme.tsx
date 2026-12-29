import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Alert } from '@/device/alert';
import { changeAmount } from '@/features/ledger/calc';
import { deleteRow, type LedgerData, saveRecurring } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { costName, EXPENSE_LABELS, type ExpenseType, type RecurringExpense } from '@/features/ledger/types';
import { readAmount } from '@/features/ledger/validate';
import { addMonths, formatMonth } from '@/lib/dates';
import { formatTL, kurusToInput } from '@/lib/money';
import { Arrow } from '@/ui/DayPicker';
import { Button, Card, Chips, closeForm, Field, Label, Notice, Screen, Segmented, Txt } from '@/ui/kit';
import { notify } from '@/ui/notify';
import { useLeaveGuard } from '@/ui/useLeaveGuard';
import { useSave } from '@/ui/useSave';

const FIXED_TYPES: ExpenseType[] = ['bagkur', 'muhasebeci', 'motor', 'sigorta', 'mtv', 'telefon', 'oda', 'diger'];

/** One monthly payment: a new one, or a change to one that is already in the ledger. */
export default function PaymentScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data } = useLedger();
  if (!data) return <Screen edges={[]}>{null}</Screen>;
  return <PaymentForm key={id ?? 'yeni'} id={id} data={data} />;
}

function PaymentForm({ id, data }: { id?: string; data: LedgerData }) {
  const { db, now, refresh } = useLedger();
  const { saving, save } = useSave();
  const existing = data.recurring.find((r) => String(r.id) === id);
  const thisMonth = now.slice(0, 7);

  const [type, setType] = useState<ExpenseType>(existing?.type ?? 'bagkur');
  const [amount, setAmount] = useState(kurusToInput(existing?.amount));
  const [note, setNote] = useState(existing?.note ?? '');
  const [per, setPer] = useState<'ay' | 'yil'>('ay');
  // A raise is usually entered in the month it starts; a payment that has ended is corrected from its first month.
  const [month, setMonth] = useState(existing?.endMonth && existing.endMonth < thisMonth ? existing.startMonth : thisMonth);

  // A year back for a payment that began before the app, a year ahead for a raise that is already known.
  const first = existing?.startMonth ?? addMonths(thisMonth, -12);
  const last = existing?.endMonth ?? addMonths(thisMonth, 12);

  // A raise entered as a second payment would be taken off twice.
  const twice = !existing && type !== 'diger' && data.recurring.some((r) => r.type === type && (r.endMonth == null || r.endMonth >= thisMonth));

  const allowLeaving = useLeaveGuard(amount !== kurusToInput(existing?.amount) || note !== (existing?.note ?? ''));
  const saveAndClose = (task: () => Promise<unknown>) =>
    save(async () => {
      await task();
      await refresh();
      allowLeaving();
      closeForm();
    });

  const submit = () => {
    const read = readAmount(amount, 'Tutar', 'Ödediğin tutarı yaz.');
    if (!read.ok || read.value === 0) {
      notify(read.ok ? 'Tutar sıfır' : read.problem.title, read.ok ? 'Ödediğin tutarı yaz.' : read.problem.message);
      return;
    }
    const monthly = per === 'yil' ? Math.round(read.value / 12) : read.value;
    saveAndClose(async () => {
      const named = type === 'diger' ? note.trim() || null : null;
      if (!existing) return saveRecurring(db, { type, amount: monthly, startMonth: month, endMonth: null, note: named });
      const [kept, ...added] = changeAmount({ ...existing, note: named }, monthly, month);
      await db.withTransactionAsync(async () => {
        await saveRecurring(db, kept, existing.id);
        for (const r of added) await saveRecurring(db, r);
      });
    });
  };

  const finish = (r: RecurringExpense) => {
    const end = (endMonth: string) => () => saveAndClose(() => saveRecurring(db, { ...r, endMonth }, r.id));
    Alert.alert('Son ödediğin ay hangisi?', 'Sonraki aylarda düşülmez, geçmiş aylar olduğu gibi kalır.', [
      { text: 'Vazgeç', style: 'cancel' },
      ...(r.startMonth < thisMonth ? [{ text: formatMonth(addMonths(thisMonth, -1)), onPress: end(addMonths(thisMonth, -1)) }] : []),
      { text: formatMonth(thisMonth), onPress: end(thisMonth) },
    ]);
  };

  const remove = (r: RecurringExpense) =>
    Alert.alert('Ödemeyi sil', 'Geçmiş aylardan da silinir; o ayların neti değişir. Yalnız bitirmek istiyorsan “Artık ödemiyorum”u seç.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => saveAndClose(() => deleteRow(db, 'recurring_expense', r.id)),
      },
    ]);

  return (
    <Screen edges={[]} footer={<Button testID="kaydet" title="Kaydet" disabled={saving} onPress={submit} />}>
      {existing ? null : (
        <Card title="Tür">
          <Chips options={FIXED_TYPES.map((t) => ({ value: t, label: EXPENSE_LABELS[t] }))} value={type} onChange={setType} />
          {twice ? <Notice>{`${EXPENSE_LABELS[type]} zaten kayıtlı. Zam geldiyse geri dönüp listeden ona dokun; buradan eklersen ikisi de düşülür.`}</Notice> : null}
        </Card>
      )}
      <Card title={existing ? costName(existing) : undefined}>
        {type === 'diger' ? <Field label="Ne için?" value={note} onChangeText={setNote} placeholder="Örneğin depo kirası" /> : null}
        <Segmented
          options={[
            { value: 'ay', label: 'Aylık tutar' },
            { value: 'yil', label: 'Yıllık tutar' },
          ]}
          value={per}
          onChange={setPer}
        />
        <Field
          label="Tutar"
          hint={per === 'yil' ? 'Yıllık tutar 12 aya bölünür' : undefined}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0"
          autoFocus={!existing}
        />
      </Card>
      <Card title={existing ? 'Yeni tutar hangi aydan itibaren?' : 'Hangi aydan beri ödüyorsun?'}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Arrow dir="geri" label="Önceki ay" disabled={month <= first} onPress={() => setMonth(addMonths(month, -1))} />
          <Txt size={17} w="700">
            {formatMonth(month)}
          </Txt>
          <Arrow dir="ileri" label="Sonraki ay" disabled={month >= last} onPress={() => setMonth(addMonths(month, 1))} />
        </View>
        {existing ? (
          <Label>
            {month > existing.startMonth
              ? `${formatMonth(addMonths(month, -1))} ve öncesi ${formatTL(existing.amount)} olarak kalır.`
              : `Ödemenin başından beri bütün aylar değişir.`}
          </Label>
        ) : null}
      </Card>
      {existing ? (
        <>
          {existing.endMonth && existing.endMonth < thisMonth ? null : <Button kind="secondary" title="Artık ödemiyorum" disabled={saving} onPress={() => finish(existing)} />}
          <Button kind="danger" title="Sil" disabled={saving} onPress={() => remove(existing)} />
        </>
      ) : null}
    </Screen>
  );
}
