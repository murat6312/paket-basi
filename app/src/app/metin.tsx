import { Stack, useLocalSearchParams } from 'expo-router';

import { legalText } from '@/legal/legal';
import { Body, Card, Screen } from '@/ui/kit';

/** The privacy policy or the terms of use, readable without a connection. */
export default function LegalScreen() {
  const { ad } = useLocalSearchParams<{ ad?: string }>();
  const text = legalText(ad === 'kosullar' ? 'kosullar' : 'gizlilik');
  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: text.baslik }} />
      {text.bolumler.map((b, i) => (
        <Card key={i} title={b.baslik}>
          {b.metin?.map((p) => (
            <Body key={p} muted>
              {p}
            </Body>
          ))}
          {b.liste?.map((p) => (
            <Body key={p} muted>{`• ${p}`}</Body>
          ))}
        </Card>
      ))}
    </Screen>
  );
}
