import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { shown, summaryOf } from '@/features/ledger/calc';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { MissingHours } from '@/features/ledger/MissingHours';
import { RecordList } from '@/features/ledger/RecordList';
import { EXPENSE_LABELS, type ExpenseType } from '@/features/ledger/types';
import { Locked } from '@/features/premium/Locked';
import { FREE_HISTORY_DAYS, visibleRange } from '@/features/premium/plan';
import { usePremium } from '@/features/premium/PremiumProvider';
import { estimateTax, readTaxSettings } from '@/features/tax/tax';
import { type Day, formatDayShort, inRange } from '@/lib/dates';
import { formatCount, formatMinutes, formatTL } from '@/lib/money';
import { IconDisc } from '@/ui/icons';
import { Card, Label, Receipt, ReceiptDivider, ReceiptLine, Screen, Stat, Stats, Title, Txt } from '@/ui/kit';
import { type Period, PeriodPicker, rangeFor } from '@/ui/PeriodPicker';
import { useColors } from '@/ui/theme';

/** Where the money went, largest first; the bar compares it with the largest. */
function CostRow({ type, amount, most, total }: { type: ExpenseType; amount: number; most: number; total: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 }}>
      <IconDisc name={type} size={36} />
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Txt w="600" style={{ flex: 1 }}>
            {EXPENSE_LABELS[type]}
          </Txt>
          <Txt color="muted">{`%${Math.round((amount / total) * 100)}`}</Txt>
          <Txt w="700">{formatTL(amount)}</Txt>
        </View>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: c.line }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: c.accent, width: `${Math.max(1, (amount / most) * 100)}%` }} />
        </View>
      </View>
    </View>
  );
}

export default function SummaryScreen() {
  const { data, now } = useLedger();
  const { can } = usePremium();
  const [period, setPeriod] = useState<Period>('ay');
  // Null is the period of today, so it moves on with the day.
  const [picked, setPicked] = useState<Day | null>(null);
  if (!data) return <Screen>{null}</Screen>;
  const anchor = picked ?? now;

  const whole = rangeFor(period, anchor);
  // Without a subscription only the last days are summarized; older records stay on the phone untouched.
  const range = visibleRange(whole, now, can('gecmis'));
  const picker = (
    <PeriodPicker
      period={period}
      anchor={anchor}
      now={now}
      onChange={(p, a) => {
        setPeriod(p);
        setPicked(inRange(now, rangeFor(p, a)) ? null : a);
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

  const s = summaryOf(data, range, now);
  const r = shown(s);
  const taxSettings = readTaxSettings(data.settings);
  const tax = estimateTax(range, data, taxSettings, now);
  const taxYear = Number(range.end.slice(0, 4));
  const costRows = (Object.entries(s.costsByType) as [ExpenseType, number][]).sort((a, b) => b[1] - a[1]);

  return (
    <Screen>
      <Title>Özet</Title>
      {picker}
      {range.start !== whole.start ? (
        <Label>{`Ücretsiz sürüm son ${FREE_HISTORY_DAYS} günü gösterir: ${formatDayShort(range.start)} ve sonrası.`}</Label>
      ) : null}

      <Receipt>
        <Txt color="heroMuted" w="600">
          Cebine kalan (vergi öncesi)
        </Txt>
        <Txt size={44} w="800" color="heroText" numberOfLines={1} adjustsFontSizeToFit>
          {formatTL(r.net)}
        </Txt>
        <ReceiptDivider />
        <ReceiptLine left="Platform kazancı" right={formatTL(r.gross)} />
        <ReceiptLine left="Bahşiş" right={`+ ${formatTL(r.tips)}`} />
        {s.vat > 0 ? <ReceiptLine left="Devlete ayrılan KDV" right={`− ${formatTL(r.vat)}`} /> : null}
        <ReceiptLine left="Masraflar" right={`− ${formatTL(r.costs - r.vat)}`} />
        <ReceiptDivider />
        {!can('vergi') ? (
          <ReceiptLine left="Tahmini gelir vergisi" right="Abonelikle ›" onPress={() => router.push('/abonelik')} />
        ) : tax.tax == null ? (
          <ReceiptLine left="Tahmini gelir vergisi" right="Usulünü seç ›" onPress={() => router.push('/vergi')} />
        ) : (
          <>
            <ReceiptLine
              left={taxSettings.method === 'basit' ? 'Gelir vergisi (basit usulde istisna)' : 'Tahmini gelir vergisi'}
              right={`− ${formatTL(tax.tax)} ›`}
              onPress={() => router.push('/vergi')}
            />
            <ReceiptLine left="Vergi sonrası tahmini net" right={formatTL(r.net - Math.round(tax.tax / 100) * 100)} strong />
          </>
        )}
      </Receipt>

      <Card>
        <Stats>
          <Stat label="Saat başı net" value={s.netPerHour == null ? '–' : formatTL(s.netPerHour)} />
          <Stat label="Paket başı net" value={s.netPerPackage == null ? '–' : formatTL(s.netPerPackage)} />
          <Stat label="Masrafa giden" value={s.income > 0 ? `%${Math.round((s.costs / s.income) * 100)}` : '–'} />
        </Stats>
        <Stats style={{ paddingTop: 12 }}>
          <Stat label="Çalışılan gün" value={s.workedDays ? String(s.workedDays) : '–'} />
          <Stat label="Toplam süre" value={s.minutes ? formatMinutes(s.minutes) : '–'} />
          <Stat label="Paket" value={formatCount(s.packages)} />
        </Stats>
        <MissingHours summary={s} entries={data.entries} range={range} />
        {s.costPerKm != null ? (
          <View style={{ paddingTop: 12, gap: 4 }}>
            <Stats>
              <Stat label="Kilometre başı maliyet (yakıt, bakım, lastik)" value={formatTL(s.costPerKm, true)} />
            </Stats>
            {s.entriesWithKm < s.entries ? (
              <Label>{`Kilometre ${s.entries} kaydın ${s.entriesWithKm} tanesinde yazılı; eksik günler yüzünden bu rakam olduğundan yüksek görünür.`}</Label>
            ) : null}
          </View>
        ) : null}
      </Card>

      {costRows.length > 0 ? (
        <Card title="Para nereye gitti">
          {costRows.map(([type, amount]) => (
            <CostRow key={type} type={type} amount={amount} most={costRows[0][1]} total={s.costs} />
          ))}
          <Label>Aylık ödemelerin bu döneme düşen payı dahildir.</Label>
        </Card>
      ) : null}

      <RecordList data={data} range={range} showDay />
      {can('vergi') && tax.tax != null && taxSettings.method === 'gercek' && tax.year !== taxYear ? (
        <Label>{`${taxYear} gelir vergisi dilimleri bu sürümde yok; tahmin ${tax.year} dilimleriyle yapıldı.`}</Label>
      ) : null}
      <Label>Vergi rakamları tahminidir. Kendi durumun için mali müşavirine danış.</Label>
    </Screen>
  );
}
