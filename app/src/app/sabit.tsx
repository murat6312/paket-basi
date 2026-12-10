import { useState } from 'react';
import { Alert } from 'react-native';

import { deleteRow, saveRecurring } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { EXPENSE_LABELS, type ExpenseType } from '@/features/ledger/types';
import { formatMonth, today } from '@/lib/dates';
import { formatTL, parseKurus } from '@/lib/money';
import { Body, Button, Card, Chips, Field, Label, Line, Screen, Segmented } from '@/ui/kit';

const FIXED_TYPES: ExpenseType[] = ['bagkur', 'muhasebeci', 'sigorta', 'telefon', 'oda', 'diger'];

export default function RecurringScreen() {
  const { db, data, refresh } = useLedger();
  const [type, setType] = useState<ExpenseType>('bagkur');
  const [amount, setAmount] = useState('');
  const [per, setPer] = useState<'ay' | 'yil'>('ay');
  if (!data) return <Screen edges={[]}>{null}</Screen>;

  const thisMonth = today().slice(0, 7);
  const active = data.recurring.filter((r) => r.endMonth == null || r.endMonth >= thisMonth);

  const add = async () => {
    const k = parseKurus(amount);
    if (k == null) {
      Alert.alert('Tutar eksik', 'Ödediğin tutarı yaz.');
      return;
    }
    await saveRecurring(db, { type, amount: per === 'yil' ? Math.round(k / 12) : k, startMonth: thisMonth, endMonth: null });
    setAmount('');
    await refresh();
  };

  const manage = (id: number, name: string) =>
    Alert.alert(name, 'Bu ödemeyi bitirmek mi, tamamen silmek mi istiyorsun?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Bu ay son olsun',
        onPress: async () => {
          const r = data.recurring.find((x) => x.id === id)!;
          await saveRecurring(db, { ...r, endMonth: thisMonth }, id);
          await refresh();
        },
      },
      {
        text: 'Sil (geçmiş aylardan da)',
        style: 'destructive',
        onPress: async () => {
          await deleteRow(db, 'recurring_expense', id);
          await refresh();
        },
      },
    ]);

  return (
    <Screen edges={[]}>
      <Card>
        <Body>Bir kez gir, her ay kendiliğinden düşülsün. Ayın payı o ay çalıştığın günlere bölünür.</Body>
      </Card>

      <Card>
        <Label>Kayıtlı ödemeler</Label>
        {active.length === 0 ? <Label>Henüz yok.</Label> : null}
        {active.map((r) => (
          <Line
            key={r.id}
            left={`${EXPENSE_LABELS[r.type]} · ${formatMonth(r.startMonth)}’dan${r.endMonth ? ` ${formatMonth(r.endMonth)}’a` : ''}`}
            right={`${formatTL(r.amount)}/ay`}
            onPress={() => manage(r.id, EXPENSE_LABELS[r.type])}
          />
        ))}
      </Card>

      <Card>
        <Label>Yeni ödeme</Label>
        <Chips options={FIXED_TYPES.map((t) => ({ value: t, label: EXPENSE_LABELS[t] }))} value={type} onChange={setType} />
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
        />
        <Button title="Ekle" onPress={add} />
      </Card>
    </Screen>
  );
}
