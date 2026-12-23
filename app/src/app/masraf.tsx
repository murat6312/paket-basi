import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { deleteRow, saveExpense, type LedgerData } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { EXPENSE_LABELS, EXPENSE_TYPES, type ExpenseType } from '@/features/ledger/types';
import { readExpense } from '@/features/ledger/validate';
import { type Day, today } from '@/lib/dates';
import { decimalToInput, kurusToInput } from '@/lib/money';
import { DayPicker } from '@/ui/DayPicker';
import { Button, Card, Chips, closeForm, Field, Screen } from '@/ui/kit';
import { notify } from '@/ui/notify';

// Monthly items live under "Aylık sabit masraflar"; this form is for one-off costs.
const ONE_OFF: ExpenseType[] = EXPENSE_TYPES.filter((t) => t !== 'bagkur' && t !== 'oda');

export default function ExpenseScreen() {
  const { id, gun } = useLocalSearchParams<{ id?: string; gun?: string }>();
  const { data } = useLedger();
  // The form starts from the saved data, so it waits for it (a link can open this screen before it is loaded).
  if (!data) return <Screen edges={[]}>{null}</Screen>;
  return <ExpenseForm key={id ?? 'yeni'} id={id} startDay={gun} data={data} />;
}

function ExpenseForm({ id, startDay, data }: { id?: string; startDay?: Day; data: LedgerData }) {
  const { db, refresh } = useLedger();
  const existing = data.expenses.find((x) => String(x.id) === id);

  const [day, setDay] = useState<Day>(existing?.day ?? startDay ?? today());
  const [type, setType] = useState<ExpenseType>(existing?.type ?? 'yakit');
  const [amount, setAmount] = useState(kurusToInput(existing?.amount));
  const [liters, setLiters] = useState(decimalToInput(existing?.liters));
  const [note, setNote] = useState(existing?.note ?? '');

  const save = async () => {
    const read = readExpense({ amount, liters }, type === 'yakit');
    if (!read.ok) {
      notify(read.problem.title, read.problem.message);
      return;
    }
    await saveExpense(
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
    closeForm();
  };

  const remove = () =>
    Alert.alert('Kaydı sil', 'Bu masraf silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          await deleteRow(db, 'expense', existing!.id);
          await refresh();
          closeForm();
        },
      },
    ]);

  const types = existing && !ONE_OFF.includes(existing.type) ? [...ONE_OFF, existing.type] : ONE_OFF;
  return (
    <Screen edges={[]}>
      <Card>
        <DayPicker value={day} onChange={setDay} />
      </Card>
      <Card title="Tür">
        <Chips options={types.map((t) => ({ value: t, label: EXPENSE_LABELS[t] }))} value={type} onChange={setType} />
      </Card>
      <Card>
        <Field label="Tutar" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" autoFocus={!existing} />
        {type === 'yakit' ? (
          <Field label="Litre" hint="İsteğe bağlı" value={liters} onChangeText={setLiters} keyboardType="decimal-pad" placeholder="–" />
        ) : null}
        <Field label="Not" value={note} onChangeText={setNote} placeholder="–" />
      </Card>
      <Button testID="kaydet" title="Kaydet" onPress={save} />
      {existing ? <Button kind="danger" title="Sil" onPress={remove} /> : null}
    </Screen>
  );
}
