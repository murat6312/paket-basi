import { VAT_SETTING } from '@/features/ledger/calc';
import { setSetting } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { readTaxSettings, rulesFor, type TaxMethod } from '@/features/tax/tax';
import { formatTL } from '@/lib/money';
import { Body, Card, Chips, Label, Line, Notice, Screen, SwitchRow } from '@/ui/kit';

const METHODS: { value: TaxMethod; label: string }[] = [
  { value: 'gercek', label: 'Gerçek usul' },
  { value: 'basit', label: 'Basit usul' },
  { value: 'bilmiyorum', label: 'Bilmiyorum' },
];

export default function TaxSettingsScreen() {
  const { db, data, now, refresh } = useLedger();
  if (!data) return <Screen edges={[]}>{null}</Screen>;

  const settings = readTaxSettings(data.settings);
  const thisYear = Number(now.slice(0, 4));
  const { year, rules } = rulesFor(thisYear);
  const save = async (key: string, value: string) => {
    await setSetting(db, key, value);
    await refresh();
  };

  return (
    <Screen edges={[]}>
      <Card title="Bu bir tahmindir">
        <Body muted>
          Uygulama beyanname hazırlamaz ve vergi danışmanlığı vermez. Ödeyeceğin vergiyi mali müşavirin hesaplar; bu ekran yalnız fikir verir.
        </Body>
      </Card>

      <Card title="Vergilendirme usulün">
        <Chips options={METHODS} value={settings.method} onChange={(m) => save('vergi_usul', m)} />
        <Label>
          Vergi levhanda yazar; emin değilsen muhasebecine sor. Basit usulde ticari kazanç gelir vergisinden istisnadır. 2026’dan itibaren
          büyükşehirlerde birçok esnaf gerçek usule geçirildi.
        </Label>
      </Card>

      {settings.method !== 'basit' ? (
        <Card>
          <SwitchRow
            label="Platform bana KDV dahil ödüyor"
            hint="Açarsan platform kazancının içindeki %20 KDV her gün kenara ayrılır ve cebine kalan ona göre hesaplanır. Emin değilsen kestiğin faturaya bak: yatan para faturanın KDV dahil toplamıysa aç."
            value={data.settings[VAT_SETTING] === '1'}
            onValueChange={(on) => save(VAT_SETTING, on ? '1' : '0')}
          />
          {data.settings[VAT_SETTING] === '1' ? (
            <Label>
              Yakıt gibi masraflarının faturasındaki KDV’yi düşebiliyorsan ya da platform KDV’nin bir kısmını kendisi yatırıyorsa ödeyeceğin daha az
              çıkar.
            </Label>
          ) : null}
        </Card>
      ) : null}

      {settings.method === 'gercek' ? (
        <Card>
          <SwitchRow
            label="Genç girişimci istisnası"
            hint={`İşe başlarken 29 yaşını doldurmamış ve ilk kez mükellef olduysan, ilk 3 yıl kazancın ${formatTL(rules.youngExemption)}’lik kısmı vergiden istisna.`}
            value={settings.young}
            onValueChange={(on) => save('vergi_genc', on ? '1' : '0')}
          />
        </Card>
      ) : null}

      <Card title={`${year} gelir vergisi dilimleri`}>
        <Label>Ücret dışı gelirler için.</Label>
        {rules.brackets.map(([upTo, rate], i) => {
          const lower = i === 0 ? 0 : rules.brackets[i - 1][0];
          const left = upTo === Infinity ? `${formatTL(lower)} üstü` : `${formatTL(lower)} – ${formatTL(upTo)}`;
          return <Line key={rate} left={left} right={`%${rate}`} />;
        })}
        {year !== thisYear ? (
          <Notice>{`${thisYear} dilimleri bu sürümde yok; tahmin ${year} dilimleriyle yapılıyor. Dilimler her yıl arttığı için gerçek vergin daha düşük çıkabilir.`}</Notice>
        ) : null}
      </Card>

      <Label>
        Nasıl hesaplanır: yılbaşından bugüne kârın yıla yayılır (yılın ilk 60 gününde son bir yılına bakılır), dilimlere göre yıllık vergi ve
        ortalama oran bulunur, seçtiğin döneme bu oran uygulanır. Bağ-Kur masraf olarak düşülür, trafik cezası düşülmez. Geçici vergi aynı yıllık
        verginin peşin ödemesidir; “Gelir vergisi” masrafı olarak yazarsan tahminden iner. Kaynak: Gelir Vergisi Genel Tebliği Seri No. 332.
      </Label>
    </Screen>
  );
}
