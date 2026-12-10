import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { deleteRow, saveExpense } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { EXPENSE_LABELS, EXPENSE_TYPES, type ExpenseType } from '@/features/ledger/types';
import { type Day, today } from '@/lib/dates';
import { kurusToInput, parseDecimal, parseKurus } from '@/lib/money';
import { DayPicker } from '@/ui/DayPicker';
import { Button, Card, Chips, Field, Label, Screen } from '@/ui/kit';

// Monthly items live under "Aylık sabit masraflar"; this form is for one-off costs.
const ONE_OFF: ExpenseType[] = EXPENSE_TYPES.filter((t) => t !== 'bagkur' && t !== 'oda');

export default function ExpenseScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { db, data, refresh } = useLedger();
  const existing = data?.expenses.find((x) => String(x.id) === id);

  const [day, setDay] = useState<Day>(existing?.day ?? today());
  const [type, setType] = useState<ExpenseType>(existing?.type ?? 'yakit');
  const [amount, setAmount] = useState(kurusToInput(existing?.amount));
  const [liters, setLiters] = useState(existing?.liters != null ? String(existing.liters).replace('.', ',') : '');
  const [note, setNote] = useState(existing?.note ?? '');

  if (!data) return <Screen edges={[]}>{null}</Screen>;

  const save = async () => {
    const amountK = parseKurus(amount);
    if (amountK == null) {
      Alert.alert('Tutar eksik', 'Ödediğin tutarı yaz.');
      return;
    }
    await saveExpense(
      db,
      {
        day,
        type,
        amount: amountK,
        liters: type === 'yakit' ? parseDecimal(liters) : null,
        note: note.trim() || null,
        source: existing?.source ?? 'elle',
      },
      existing?.id,
    );
    await refresh();
    router.back();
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
          router.back();
        },
      },
    ]);

  const types = existing && !ONE_OFF.includes(existing.type) ? [...ONE_OFF, existing.type] : ONE_OFF;
  return (
    <Screen edges={[]}>
      <Card>
        <DayPicker value={day} onChange={setDay} />
      </Card>
      <Card>
        <Label>Tür</Label>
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
