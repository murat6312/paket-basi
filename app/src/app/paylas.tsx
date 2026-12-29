import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { type ComponentRef, useRef, useState } from 'react';
import { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { APP_NAME } from '@/config';
import { byPlatform, shown, summaryOf } from '@/features/ledger/calc';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { addDays, formatDayShort } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { Button, Card, Receipt, ReceiptDivider, ReceiptLine, Screen, SwitchRow, Txt } from '@/ui/kit';
import { notifyFailed } from '@/ui/notify';

// Fixed colours, so the paper around the receipt looks the same in dark mode.
const PAPER = '#F4F1EC';
const INK = '#1B1A18';
const INK_SOFT = '#66625B';

export default function ShareWeekScreen() {
  const { data, now } = useLedger();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [hideMoney, setHideMoney] = useState(false);
  if (!data) return <Screen edges={[]}>{null}</Screen>;

  // The last seven days, not the calendar week: on a Monday the calendar week would be empty.
  const range = { start: addDays(now, -6), end: now };
  const s = summaryOf(data, range, now);
  const best = byPlatform(s, data.entries.filter((e) => e.minutes > 0), range)[0];
  const bestName = best ? data.platforms.find((p) => String(p.id) === best.key)?.name : null;

  const share = async () => {
    try {
      const image = new File(await captureRef(card, { format: 'png', quality: 1 }));
      // The iPhone shows the file's name, which is a random code at first.
      const named = new File(Paths.cache, 'paket-basi-haftam.png');
      if (named.exists) named.delete();
      await image.move(named);
      await Sharing.shareAsync(named.uri, { mimeType: 'image/png', dialogTitle: 'Haftanı paylaş' });
    } catch (e) {
      notifyFailed('Paylaşılamadı', e);
    }
  };

  const r = shown(s);
  return (
    <Screen edges={[]}>
      {/* Captured as the shared image: the app's receipt on its paper background. */}
      <View ref={card} collapsable={false} style={{ backgroundColor: PAPER, padding: 18, gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12, paddingHorizontal: 4 }}>
          <Txt size={22} w="800" style={{ color: INK }}>
            Son 7 günüm
          </Txt>
          <Txt size={14} w="600" style={{ color: INK_SOFT }}>{`${formatDayShort(range.start)} – ${formatDayShort(range.end)}`}</Txt>
        </View>
        <Receipt paper={PAPER}>
          <Txt w="600" color="heroMuted">
            {!hideMoney ? 'Cebime kalan' : s.workedDays ? 'Çalıştığım' : 'Teslim ettiğim'}
          </Txt>
          <Txt size={48} w="800" color="heroText" numberOfLines={1} adjustsFontSizeToFit>
            {!hideMoney ? formatTL(r.net) : s.workedDays ? `${s.workedDays} gün` : `${s.packages} paket`}
          </Txt>
          <ReceiptDivider />
          {hideMoney ? null : (
            <>
              <ReceiptLine left="Kazanç" right={formatTL(r.income)} />
              <ReceiptLine left="Masraf" right={`− ${formatTL(r.costs)}`} />
              {s.netPerHour == null ? null : <ReceiptLine left="Saat başı net" right={formatTL(s.netPerHour)} strong />}
              {s.netPerPackage == null ? null : <ReceiptLine left="Paket başı net" right={formatTL(s.netPerPackage)} strong />}
              <ReceiptDivider />
              {s.workedDays ? <ReceiptLine left="Çalıştığım" right={`${s.workedDays} gün`} /> : null}
            </>
          )}
          {s.minutes ? <ReceiptLine left="Süre" right={formatMinutes(s.minutes)} /> : null}
          {s.packages && !(hideMoney && !s.workedDays) ? <ReceiptLine left="Teslim ettiğim" right={`${s.packages} paket`} /> : null}
          {bestName && !hideMoney ? <ReceiptLine left="En kârlı platformum" right={bestName} /> : null}
        </Receipt>
        <Txt size={14} w="700" style={{ color: INK_SOFT, textAlign: 'center' }}>
          {`${APP_NAME} uygulaması${hideMoney ? '' : ' · vergi hariç'}`}
        </Txt>
      </View>

      <Card>
        <SwitchRow
          label="Tutarları gizle"
          hint="Gruba atarken kazancını göstermek istemezsen yalnız gün, saat ve paket görünür."
          value={hideMoney}
          onValueChange={setHideMoney}
        />
      </Card>
      <Button testID="paylas" icon="paylas" title="Paylaş" onPress={share} />
    </Screen>
  );
}
