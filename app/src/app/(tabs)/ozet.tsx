import { useState } from 'react';

import { summarize } from '@/features/ledger/calc';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { RecordList } from '@/features/ledger/RecordList';
import { EXPENSE_LABELS, type ExpenseType } from '@/features/ledger/types';
import { type Day, today } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { Big, Card, Label, Line, Screen, Title } from '@/ui/kit';
import { type Period, PeriodPicker, rangeFor } from '@/ui/PeriodPicker';

export default function SummaryScreen() {
  const { data } = useLedger();
  const [period, setPeriod] = useState<Period>('ay');
  const [anchor, setAnchor] = useState<Day>(today());
  if (!data) return <Screen>{null}</Screen>;

  const range = rangeFor(period, anchor);
  const s = summarize(range, data.entries, data.expenses, data.recurring);
  const costRows = (Object.entries(s.costsByType) as [ExpenseType, number][]).sort((a, b) => b[1] - a[1]);

  return (
    <Screen>
      <Title>Özet</Title>
      <PeriodPicker
        period={period}
        anchor={anchor}
        onChange={(p, a) => {
          setPeriod(p);
          setAnchor(a);
        }}
      />

      <Card accent>
        <Label>Cebine kalan (vergi hariç)</Label>
        <Big negative={s.net < 0}>{formatTL(s.net)}</Big>
        <Line left="Platform kazancı" right={formatTL(s.gross)} />
        <Line left="Bahşiş" right={`+ ${formatTL(s.tips)}`} />
        <Line left="Masraflar" right={`− ${formatTL(s.costs)}`} />
        <Line left="Net" right={formatTL(s.net)} strong />
      </Card>

      <Card>
        <Line left="Saat başı net" right={s.netPerHour == null ? '–' : formatTL(s.netPerHour, true)} strong />
        <Line left="Paket başı net" right={s.netPerPackage == null ? '–' : formatTL(s.netPerPackage, true)} />
        <Line left="Çalışılan gün" right={String(s.workedDays)} />
        <Line left="Toplam süre" right={s.minutes ? formatMinutes(s.minutes) : '–'} />
        <Line left="Teslim edilen paket" right={String(s.packages)} />
        <Line left="Masrafa giden pay" right={s.income > 0 ? `%${Math.round((s.costs / s.income) * 100)}` : '–'} />
      </Card>

      {costRows.length > 0 ? (
        <Card>
          <Label>Masraf dökümü (aylık sabitlerin bu döneme düşen payı dahil)</Label>
          {costRows.map(([type, amount]) => (
            <Line key={type} left={EXPENSE_LABELS[type]} right={formatTL(amount)} />
          ))}
        </Card>
      ) : null}

      <RecordList data={data} range={range} showDay />
      <Label>Gelir vergisi ve KDV dahil değildir; vergilendirme usulüne göre değişir. Kendi durumun için mali müşavirine danış.</Label>
    </Screen>
  );
}
