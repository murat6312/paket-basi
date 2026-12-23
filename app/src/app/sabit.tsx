import { useState } from 'react';
import { Alert } from 'react-native';

import { deleteRow, saveRecurring } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { EXPENSE_LABELS, type ExpenseType } from '@/features/ledger/types';
import { readAmount } from '@/features/ledger/validate';
import { formatMonth, today } from '@/lib/dates';
import { formatTL, numberSuffix } from '@/lib/money';
import { IconDisc } from '@/ui/icons';
import { Body, Button, Card, Chips, Field, Label, ListRow, Screen, Segmented } from '@/ui/kit';
import { notify } from '@/ui/notify';

const FIXED_TYPES: ExpenseType[] = ['bagkur', 'muhasebeci', 'sigorta', 'telefon', 'oda', 'diger'];

/** "Aralık 2026’dan", with the suffix the year takes when read aloud. */
const monthFrom = (key: string) => `${formatMonth(key)}’${numberSuffix(Number(key.slice(0, 4)), 'from')}`;
/** "Aralık 2026’ya" */
const monthTo = (key: string) => `${formatMonth(key)}’${numberSuffix(Number(key.slice(0, 4)), 'to')}`;

export default function RecurringScreen() {
  const { db, data, refresh } = useLedger();
  const [type, setType] = useState<ExpenseType>('bagkur');
  const [amount, setAmount] = useState('');
  const [per, setPer] = useState<'ay' | 'yil'>('ay');
  if (!data) return <Screen edges={[]}>{null}</Screen>;

  const thisMonth = today().slice(0, 7);
  const active = data.recurring.filter((r) => r.endMonth == null || r.endMonth >= thisMonth);

  const add = async () => {
    const read = readAmount(amount, 'Tutar', 'Ödediğin tutarı yaz.');
    if (!read.ok || read.value === 0) {
      notify(read.ok ? 'Tutar sıfır' : read.problem.title, read.ok ? 'Ödediğin tutarı yaz.' : read.problem.message);
      return;
    }
    const k = read.value;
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
        <Body muted>Bir kez gir, her ay kendiliğinden düşülsün. Biten bir ayın payı o ay çalıştığın günlere bölünür. İçinde bulunduğun ay ise bugüne kadar geçen günlere göre düşülür; ilk çalıştığın gün bütün ayı taşımasın diye.</Body>
      </Card>

      <Card title="Kayıtlı ödemeler">
        {active.length === 0 ? <Label>Henüz yok.</Label> : null}
        {active.map((r) => (
          <ListRow
            key={r.id}
            start={<IconDisc name={r.type} />}
            title={EXPENSE_LABELS[r.type]}
            sub={`${monthFrom(r.startMonth)}${r.endMonth ? ` ${monthTo(r.endMonth)}` : ' beri'}`}
            value={`${formatTL(r.amount)}/ay`}
            valueColor="text"
            onPress={() => manage(r.id, EXPENSE_LABELS[r.type])}
          />
        ))}
      </Card>

      <Card title="Yeni ödeme">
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
