import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Alert } from '@/device/alert';
import { VAT_SETTING } from '@/features/ledger/calc';
import { deleteRow, saveExpense, type LedgerData } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { type Expense, EXPENSE_LABELS, EXPENSE_TYPES, type ExpenseType } from '@/features/ledger/types';
import { readDay, readExpense } from '@/features/ledger/validate';
import { askForReview } from '@/features/review';
import type { Day } from '@/lib/dates';
import { decimalToInput, kurusToInput } from '@/lib/money';
import { DayPicker } from '@/ui/DayPicker';
import { Button, Card, Chips, closeForm, Field, Label, Screen } from '@/ui/kit';
import { notify } from '@/ui/notify';
import { useLeaveGuard } from '@/ui/useLeaveGuard';
import { useSave } from '@/ui/useSave';
import { useSaved } from '@/ui/useSaved';

// Monthly items live under "Aylık ödemeler"; this form is for one-off costs.
const ONE_OFF: ExpenseType[] = EXPENSE_TYPES.filter((t) => t !== 'bagkur' && t !== 'oda');

export default function ExpenseScreen() {
  const { id, gun } = useLocalSearchParams<{ id?: string; gun?: string }>();
  const { data } = useLedger();
  // The form starts from the saved data, so it waits for it (a link can open this screen before it is loaded).
  if (!data) return <Screen edges={[]}>{null}</Screen>;
  return <ExpenseForm key={id ?? 'yeni'} id={id} startDay={gun} data={data} />;
}

function ExpenseForm({ id, startDay, data }: { id?: string; startDay?: Day; data: LedgerData }) {
  const { db, now, refresh } = useLedger();
  const { saving, save } = useSave();
  const saved = useSaved();
  const existing = data.expenses.find((x) => String(x.id) === id);

  const [day, setDay] = useState<Day>(existing?.day ?? startDay ?? now);
  const [type, setType] = useState<ExpenseType>(existing?.type ?? 'yakit');
  const [amount, setAmount] = useState(kurusToInput(existing?.amount));
  const [liters, setLiters] = useState(decimalToInput(existing?.liters));
  const [note, setNote] = useState(existing?.note ?? '');

  const typed = [day, type, amount, liters, note].join('|');
  const [first] = useState(typed);
  const allowLeaving = useLeaveGuard(existing ? typed !== first : [amount, liters, note].some(Boolean));

  const submit = () => {
    const when = readDay(day);
    if (!when.ok) {
      notify(when.problem.title, when.problem.message);
      return;
    }
    const read = readExpense({ amount, liters }, type === 'yakit');
    if (!read.ok) {
      notify(read.problem.title, read.problem.message);
      return;
    }
    save(async () => {
      const savedId = await saveExpense(
        db,
        {
          day,
          type,
          ...read.value,
          note: note.trim() || null,
          source: existing?.source ?? 'elle',
        },
        existing?.id,
      );
      await refresh();
      allowLeaving();
      closeForm();
      if (existing) saved('Masraf değiştirildi', () => saveExpense(db, existing, existing.id));
      else saved('Masraf kaydedildi', () => deleteRow(db, 'expense', savedId));
      askForReview(db);
    });
  };

  const remove = (r: Expense) =>
    Alert.alert('Kaydı sil', 'Bu masraf silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () =>
          save(async () => {
            await deleteRow(db, 'expense', r.id);
            await refresh();
            allowLeaving();
            closeForm();
            saved('Masraf silindi', () => saveExpense(db, r));
          }),
      },
    ]);

  const types = existing && !ONE_OFF.includes(existing.type) ? [...ONE_OFF, existing.type] : ONE_OFF;
  return (
    <Screen edges={[]} footer={<Button testID="kaydet" title="Kaydet" disabled={saving} onPress={submit} />}>
      <Card>
        <DayPicker value={day} onChange={setDay} />
      </Card>
      <Card title="Tür">
        <Chips options={types.map((t) => ({ value: t, label: EXPENSE_LABELS[t] }))} value={type} onChange={setType} />
        {type === 'kdv' && data.settings[VAT_SETTING] === '1' ? <Label>KDV kazancından her gün zaten ayrılıyor; bu ödeme ikinci kez düşülmez.</Label> : null}
      </Card>
      <Card>
        <Field label="Tutar" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" autoFocus={!existing} />
        {type === 'yakit' ? (
          <Field label="Litre" hint="İsteğe bağlı" value={liters} onChangeText={setLiters} keyboardType="decimal-pad" placeholder="–" />
        ) : null}
        <Field label={type === 'diger' ? 'Ne için?' : 'Not'} value={note} onChangeText={setNote} placeholder="–" />
      </Card>
      {existing ? <Button kind="danger" title="Sil" disabled={saving} onPress={() => remove(existing)} /> : null}
    </Screen>
  );
}
