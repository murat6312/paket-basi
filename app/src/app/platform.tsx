import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { addPlatform, deleteRow, type LedgerData, renamePlatform, setPlatformActive } from '@/features/ledger/db';
import { useLedger } from '@/features/ledger/LedgerProvider';
import { fold } from '@/features/scan/parse';
import { Button, Card, closeForm, Field, Label, Screen, SwitchRow } from '@/ui/kit';
import { notify } from '@/ui/notify';
import { useSave } from '@/ui/useSave';

const NAME_MAX = 24;

/** One platform: a new one, or the name of one in the list. */
export default function PlatformScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data } = useLedger();
  if (!data) return <Screen edges={[]}>{null}</Screen>;
  return <PlatformForm key={id ?? 'yeni'} id={id} data={data} />;
}

function PlatformForm({ id, data }: { id?: string; data: LedgerData }) {
  const { db, refresh } = useLedger();
  const { saving, save } = useSave();
  const existing = data.platforms.find((p) => String(p.id) === id);
  const [name, setName] = useState(existing?.name ?? '');
  const [active, setActive] = useState(existing?.active ?? true);
  const used = existing ? data.entries.filter((e) => e.platformId === existing.id).length : 0;

  const done = (task: () => Promise<unknown>) =>
    save(async () => {
      await task();
      await refresh();
      closeForm();
    });

  const submit = () => {
    const clean = name.replace(/\s+/g, ' ').trim();
    if (!clean) {
      notify('Ad boş', 'Platformun adını yaz.');
      return;
    }
    const same = data.platforms.find((p) => p.id !== existing?.id && fold(p.name) === fold(clean));
    if (same) {
      notify('Bu platform zaten var', same.active ? `“${same.name}” listede.` : `“${same.name}” listede ama kapalı; dokunup açabilirsin.`);
      return;
    }
    done(async () => {
      if (!existing) return addPlatform(db, clean);
      await renamePlatform(db, existing.id, clean);
      await setPlatformActive(db, existing.id, active);
    });
  };

  return (
    <Screen edges={[]} footer={<Button testID="kaydet" title="Kaydet" disabled={saving} onPress={submit} />}>
      <Card>
        <Field label="Ad" value={name} onChangeText={setName} placeholder="Platformun adı" maxLength={NAME_MAX} autoFocus={!existing} />
        {existing ? <SwitchRow label="Kayıt eklerken göster" value={active} onValueChange={setActive} /> : null}
      </Card>
      {existing && used === 0 ? <Button kind="danger" title="Sil" disabled={saving} onPress={() => done(() => deleteRow(db, 'platform', existing.id))} /> : null}
      {used > 0 ? <Label>{`Bu platformda ${used} kaydın var; bu yüzden silinmez, kapatılabilir. Ad değişince eski kayıtlarda da değişir.`}</Label> : null}
    </Screen>
  );
}
