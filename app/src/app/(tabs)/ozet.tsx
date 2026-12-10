import { router } from 'expo-router';
import { useState } from 'react';

import { summarize } from '@/features/ledger/calc';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { RecordList } from '@/features/ledger/RecordList';
import { EXPENSE_LABELS, type ExpenseType } from '@/features/ledger/types';
import { Locked } from '@/features/premium/Locked';
import { FREE_HISTORY_DAYS, visibleRange } from '@/features/premium/plan';
import { usePremium } from '@/features/premium/PremiumProvider';
import { estimateTax, readTaxSettings } from '@/features/tax/tax';
import { type Day, formatDayShort, today } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { Big, Card, Label, Line, Screen, Title } from '@/ui/kit';
import { type Period, PeriodPicker, rangeFor } from '@/ui/PeriodPicker';

export default function SummaryScreen() {
  const { data } = useLedger();
  const { can } = usePremium();
  const [period, setPeriod] = useState<Period>('ay');
  const [anchor, setAnchor] = useState<Day>(today());
  if (!data) return <Screen>{null}</Screen>;

  const picked = rangeFor(period, anchor);
  // Without a subscription only the last days are summarized; older records stay on the phone untouched.
  const range = visibleRange(picked, today(), can('gecmis'));
  const picker = (
    <PeriodPicker
      period={period}
      anchor={anchor}
      onChange={(p, a) => {
        setPeriod(p);
        setAnchor(a);
      }}
    />
  );
  if (!range) {
    return (
      <Screen>
        <Title>Özet</Title>
        {picker}
        <Locked title={`Ücretsiz sürüm son ${FREE_HISTORY_DAYS} günü gösterir`}>
          Bu dönemin kayıtları telefonunda duruyor. Abonelikle tüm geçmişini, aylarını ve yılını karşılaştırabilirsin.
        </Locked>
      </Screen>
    );
  }

  const s = summarize(range, data.entries, data.expenses, data.recurring);
  const taxSettings = readTaxSettings(data.settings);
  const tax = estimateTax(range, data, taxSettings, today());
  const taxYear = Number(range.end.slice(0, 4));
  const costRows = (Object.entries(s.costsByType) as [ExpenseType, number][]).sort((a, b) => b[1] - a[1]);

  return (
    <Screen>
      <Title>Özet</Title>
      {picker}
      {range.start !== picked.start ? (
        <Label>{`Ücretsiz sürüm son ${FREE_HISTORY_DAYS} günü gösterir: ${formatDayShort(range.start)} ve sonrası.`}</Label>
      ) : null}

      <Card accent>
        <Label>Cebine kalan (vergi hariç)</Label>
        <Big negative={s.net < 0}>{formatTL(s.net)}</Big>
        <Line left="Platform kazancı" right={formatTL(s.gross)} />
        <Line left="Bahşiş" right={`+ ${formatTL(s.tips)}`} />
        <Line left="Masraflar" right={`− ${formatTL(s.costs)}`} />
        <Line left="Net (vergi öncesi)" right={formatTL(s.net)} strong />
        {!can('vergi') ? (
          <Line left="Tahmini gelir vergisi" right="Abonelikle ›" onPress={() => router.push('/abonelik')} />
        ) : tax.tax == null ? (
          <Line left="Tahmini gelir vergisi" right="Usulünü seç ›" onPress={() => router.push('/vergi')} />
        ) : (
          <>
            <Line
              left={taxSettings.method === 'basit' ? 'Gelir vergisi (basit usulde istisna)' : 'Tahmini gelir vergisi'}
              right={`− ${formatTL(tax.tax)}`}
              onPress={() => router.push('/vergi')}
            />
            <Line left="Vergi sonrası tahmini net" right={formatTL(s.net - tax.tax)} strong />
          </>
        )}
      </Card>

      <Card>
        <Line left="Saat başı net" right={s.netPerHour == null ? '–' : formatTL(s.netPerHour, true)} strong />
        <Line left="Paket başı net" right={s.netPerPackage == null ? '–' : formatTL(s.netPerPackage, true)} />
        <Line left="Çalışılan gün" right={String(s.workedDays)} />
        <Line left="Toplam süre" right={s.minutes ? formatMinutes(s.minutes) : '–'} />
        <Line left="Teslim edilen paket" right={String(s.packages)} />
        <Line left="Masrafa giden pay" right={s.income > 0 ? `%${Math.round((s.costs / s.income) * 100)}` : '–'} />
        {s.costPerKm != null ? (
          <>
            <Line left="Kilometre başı maliyet (yakıt, bakım, lastik)" right={formatTL(s.costPerKm, true)} />
            {s.entriesWithKm < s.entries ? (
              <Label>{`Kilometre ${s.entries} kaydın ${s.entriesWithKm} tanesinde yazılı; eksik günler yüzünden bu rakam olduğundan yüksek görünür.`}</Label>
            ) : null}
          </>
        ) : null}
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
      {can('vergi') && tax.tax != null && taxSettings.method === 'gercek' && tax.year !== taxYear ? (
        <Label>{`${taxYear} gelir vergisi dilimleri bu sürümde yok; tahmin ${tax.year} dilimleriyle yapıldı.`}</Label>
      ) : null}
      <Label>Vergi rakamları tahminidir; KDV dahil değildir. Kendi durumun için mali müşavirine danış.</Label>
    </Screen>
  );
}
