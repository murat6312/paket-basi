import { router } from 'expo-router';

import { Body, Button, Card } from '@/ui/kit';
import { useColors } from '@/ui/theme';

/** Shown in place of a paid feature; leads to the subscription screen. */
export function Locked({ title, children }: { title: string; children: string }) {
  const c = useColors();
  return (
    <Card title={title} style={{ borderColor: c.accent, borderWidth: 1.5 }}>
      <Body muted>{children}</Body>
      <Button icon="kilit" title="Aboneliği gör" onPress={() => router.push('/abonelik')} />
    </Card>
  );
}
