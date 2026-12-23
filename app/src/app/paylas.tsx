import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { type ComponentRef, useRef, useState } from 'react';
import { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { byPlatform, shown, summarize } from '@/features/ledger/calc';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { addDays, formatDayShort } from '@/lib/dates';
import { formatMinutes, formatTL } from '@/lib/money';
import { Button, Card, Screen, SwitchRow, Txt } from '@/ui/kit';
import { notify } from '@/ui/notify';

// Fixed colours, so the shared image looks the same in dark mode.
const ORANGE = '#C73E0A';
const PALE = { color: '#FFE9DE' };
const WHITE = { color: '#FFFFFF' };

export default function ShareWeekScreen() {
  const { data, now } = useLedger();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [hideMoney, setHideMoney] = useState(false);
  if (!data) return <Screen edges={[]}>{null}</Screen>;

  // The last seven days, not the calendar week: on a Monday the calendar week would be empty.
  const range = { start: addDays(now, -6), end: now };
  const s = summarize(range, data.entries, data.expenses, data.recurring, now);
  const best = byPlatform(s, data.entries.filter((e) => e.minutes > 0), range)[0];
  const bestName = best ? data.platforms.find((p) => String(p.id) === best.key)?.name : null;

  const share = async () => {
    try {
      const image = new File(await captureRef(card, { format: 'png', quality: 1 }));
      // The iPhone shows the file's name, which is a random code at first.
      const named = new File(Paths.cache, 'kurye-defteri-haftam.png');
      if (named.exists) named.delete();
      await image.move(named);
      await Sharing.shareAsync(named.uri, { mimeType: 'image/png', dialogTitle: 'Haftanı paylaş' });
    } catch (e) {
      notify('Paylaşılamadı', e instanceof Error ? e.message : String(e));
    }
  };

  const big = (label: string, value: string) => (
    <View style={{ marginTop: 10 }}>
      <Txt w="600" style={PALE}>
        {label}
      </Txt>
      <Txt size={32} w="800" style={WHITE} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Txt>
    </View>
  );

  return (
    <Screen edges={[]}>
      {/* Captured as the shared image. */}
      <View ref={card} collapsable={false} style={{ backgroundColor: ORANGE, borderRadius: 24, padding: 26, minHeight: 340 }}>
        <Txt size={24} w="800" style={WHITE}>
          Son 7 günüm
        </Txt>
        <Txt style={PALE}>{`${formatDayShort(range.start)} – ${formatDayShort(range.end)}`}</Txt>
        {hideMoney ? (
          <>
            {big('Çalıştığım', `${s.workedDays} gün · ${s.minutes ? formatMinutes(s.minutes) : '0 sa'}`)}
            {s.packages ? big('Teslim ettiğim', `${s.packages} paket`) : null}
          </>
        ) : (
          <>
            {big('Cebime kalan', formatTL(shown(s).net))}
            {big('Saat başı net', s.netPerHour == null ? '–' : formatTL(s.netPerHour))}
            {big('Çalıştığım', `${s.workedDays} gün${s.packages ? ` · ${s.packages} paket` : ''}`)}
          </>
        )}
        <View style={{ flexGrow: 1, minHeight: 16 }} />
        {bestName && !hideMoney ? (
          <Txt w="700" style={WHITE}>
            {`En kârlı platformum: ${bestName}`}
          </Txt>
        ) : null}
        <Txt size={13} style={[PALE, { marginTop: 6 }]}>
          Kurye Defteri ile hesaplandı · vergi hariç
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
