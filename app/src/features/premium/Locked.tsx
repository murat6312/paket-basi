import { router } from 'expo-router';

import { Body, Button, Card } from '@/ui/kit';

/** Shown in place of a paid feature; leads to the subscription screen. */
export function Locked({ title, children }: { title: string; children: string }) {
  return (
    <Card accent>
      <Body bold>{title}</Body>
      <Body>{children}</Body>
      <Button title="Aboneliği gör" onPress={() => router.push('/abonelik')} />
    </Card>
  );
}
