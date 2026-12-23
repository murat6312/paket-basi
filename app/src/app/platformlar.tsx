import { router } from 'expo-router';

import { useLedger } from '@/features/ledger/LedgerProvider';
import { Body, Button, Card, ListRow, Screen } from '@/ui/kit';
import { PlatformDisc } from '@/ui/PlatformDisc';

export default function PlatformsScreen() {
  const { data } = useLedger();
  if (!data) return <Screen edges={[]}>{null}</Screen>;
  return (
    <Screen edges={[]}>
      <Card>
        <Body muted>Kayıt eklerken yalnız açık olanlar listelenir. Adını değiştirmek ya da kapatmak için dokun.</Body>
      </Card>
      <Card>
        {data.platforms.map((p) => (
          <ListRow
            key={p.id}
            start={<PlatformDisc platform={p} size={32} />}
            title={p.name}
            value={p.active ? 'Açık' : 'Kapalı'}
            onPress={() => router.push({ pathname: '/platform', params: { id: String(p.id) } })}
          />
        ))}
      </Card>
      <Button testID="platform-ekle" title="Platform ekle" onPress={() => router.push('/platform')} />
    </Screen>
  );
}
