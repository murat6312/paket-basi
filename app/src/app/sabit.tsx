import { router } from 'expo-router';

import { useLedger } from '@/features/ledger/LedgerProvider';
import { EXPENSE_LABELS, type RecurringExpense } from '@/features/ledger/types';
import { formatMonth } from '@/lib/dates';
import { formatTL, numberSuffix } from '@/lib/money';
import { IconDisc } from '@/ui/icons';
import { Body, Button, Card, Label, ListRow, Screen } from '@/ui/kit';

/** "Aralık 2026’dan", with the suffix the year takes when read aloud. */
const monthFrom = (key: string) => `${formatMonth(key)}’${numberSuffix(Number(key.slice(0, 4)), 'from')}`;
/** "Aralık 2026’ya" */
const monthTo = (key: string) => `${formatMonth(key)}’${numberSuffix(Number(key.slice(0, 4)), 'to')}`;

export default function RecurringScreen() {
  const { data, now } = useLedger();
  if (!data) return <Screen edges={[]}>{null}</Screen>;

  const thisMonth = now.slice(0, 7);
  const ended = data.recurring.filter((r) => r.endMonth != null && r.endMonth < thisMonth);
  const active = data.recurring.filter((r) => !ended.includes(r));

  const row = (r: RecurringExpense) => (
    <ListRow
      key={r.id}
      start={<IconDisc name={r.type} />}
      title={EXPENSE_LABELS[r.type]}
      sub={
        r.startMonth === r.endMonth
          ? `Yalnız ${formatMonth(r.startMonth)}`
          : `${monthFrom(r.startMonth)} ${r.endMonth ? `${monthTo(r.endMonth)} kadar` : r.startMonth > thisMonth ? 'itibaren' : 'beri'}`
      }
      value={`${formatTL(r.amount)}/ay`}
      valueColor="text"
      onPress={() => router.push({ pathname: '/odeme', params: { id: String(r.id) } })}
    />
  );

  return (
    <Screen edges={[]}>
      <Card>
        <Body muted>
          Bir kez gir, her ay kendiliğinden düşülsün. Tutar ayın günlerine eşit bölünür ve ilk kaydını eklediğin günden başlar; öncesine bir şey
          yazılmaz.
        </Body>
      </Card>

      <Card title="Kayıtlı ödemeler">
        {active.length === 0 ? <Label>Henüz yok.</Label> : null}
        {active.map(row)}
        {active.length > 0 ? <Label>Zam gelince ödemeye dokun, yeni tutarı ve başladığı ayı seç.</Label> : null}
      </Card>
      <Button testID="odeme-ekle" title="Ödeme ekle" onPress={() => router.push('/odeme')} />

      {ended.length > 0 ? <Card title="Biten ödemeler">{ended.map(row)}</Card> : null}
    </Screen>
  );
}
