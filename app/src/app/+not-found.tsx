import { router } from 'expo-router';

import { Body, Button, Screen, Title } from '@/ui/kit';

export default function NotFoundScreen() {
  return (
    <Screen>
      <Title>Sayfa bulunamadı</Title>
      <Body muted>Açtığın bağlantı bu uygulamada bir ekrana gitmiyor.</Body>
      <Button title="Ana ekrana dön" onPress={() => router.replace('/')} />
    </Screen>
  );
}
