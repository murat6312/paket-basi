import { Switch, Text, View } from 'react-native';

import { setSetting } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { readTaxSettings, rulesFor, type TaxMethod } from '@/features/tax/tax';
import { today } from '@/lib/dates';
import { formatTL } from '@/lib/money';
import { Body, Card, Chips, Label, Line, Screen } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const METHODS: { value: TaxMethod; label: string }[] = [
  { value: 'gercek', label: 'Gerçek usul' },
  { value: 'basit', label: 'Basit usul' },
  { value: 'bilmiyorum', label: 'Bilmiyorum' },
];

export default function TaxSettingsScreen() {
  const { db, data, refresh } = useLedger();
  const c = useColors();
  if (!data) return <Screen edges={[]}>{null}</Screen>;

  const settings = readTaxSettings(data.settings);
  const thisYear = Number(today().slice(0, 4));
  const { year, rules } = rulesFor(thisYear);
  const save = async (key: string, value: string) => {
    await setSetting(db, key, value);
    await refresh();
  };

  return (
    <Screen edges={[]}>
      <Card accent>
        <Body bold>Bu bir tahmindir.</Body>
        <Body>
          Uygulama beyanname hazırlamaz ve vergi danışmanlığı vermez. Ödeyeceğin vergiyi mali müşavirin hesaplar; bu ekran yalnız fikir verir.
        </Body>
      </Card>

      <Card>
        <Label>Vergilendirme usulün</Label>
        <Chips options={METHODS} value={settings.method} onChange={(m) => save('vergi_usul', m)} />
        <Text style={{ color: c.muted, fontSize: 12 }}>
          Vergi levhanda yazar; emin değilsen muhasebecine sor. Basit usulde ticari kazanç gelir vergisinden istisnadır. 2026’dan itibaren
          büyükşehirlerde birçok esnaf gerçek usule geçirildi.
        </Text>
      </Card>

      {settings.method === 'gercek' ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Body>Genç girişimci istisnası</Body>
              <Text style={{ color: c.muted, fontSize: 12 }}>
                {`İşe başlarken 29 yaşını doldurmamış ve ilk kez mükellef olduysan, ilk 3 yıl kazancın ${formatTL(rules.youngExemption)}’lik kısmı vergiden istisna.`}
              </Text>
            </View>
            <Switch value={settings.young} onValueChange={(on) => save('vergi_genc', on ? '1' : '0')} />
          </View>
        </Card>
      ) : null}

      <Card>
        <Label>{`${year} gelir vergisi dilimleri (ücret dışı gelirler)`}</Label>
        {rules.brackets.map(([upTo, rate], i) => {
          const lower = i === 0 ? 0 : rules.brackets[i - 1][0];
          const left = upTo === Infinity ? `${formatTL(lower)} üstü` : `${formatTL(lower)} – ${formatTL(upTo)}`;
          return <Line key={rate} left={left} right={`%${rate}`} />;
        })}
        {year !== thisYear ? (
          <Text style={{ color: c.bad, fontSize: 12 }}>
            {`${thisYear} dilimleri bu sürümde yok; tahmin ${year} dilimleriyle yapılıyor. Dilimler her yıl arttığı için gerçek vergin daha düşük çıkabilir.`}
          </Text>
        ) : null}
      </Card>

      <Label>
        Nasıl hesaplanır: yılbaşından bugüne kârın yıla yayılır, dilimlere göre yıllık vergi ve ortalama oran bulunur, seçtiğin döneme bu oran
        uygulanır. Kabuller: platform ödemeleri KDV hariç girilir (KDV tahsil edilip devlete aktarılır); Bağ-Kur zaten masraf olarak düşülür;
        geçici vergi aynı yıllık verginin peşin ödemesidir. Kaynak: Gelir Vergisi Genel Tebliği Seri No. 332.
      </Label>
    </Screen>
  );
}
