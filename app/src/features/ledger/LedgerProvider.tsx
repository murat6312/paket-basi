import { type SQLiteDatabase, useSQLiteContext } from 'expo-sqlite';
import { createContext, type ReactNode, use, useCallback, useEffect, useState } from 'react';

import { type LedgerData, loadAll } from './db';

type Ledger = { db: SQLiteDatabase; data: LedgerData | null; refresh: () => Promise<void> };

const LedgerContext = createContext<Ledger | null>(null);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [data, setData] = useState<LedgerData | null>(null);
  const refresh = useCallback(async () => setData(await loadAll(db)), [db]);
  useEffect(() => {
    let alive = true;
    loadAll(db).then(
      (d) => alive && setData(d),
      // The database closes under a running query when the system rebuilds the screen (a new font size or display size).
      (e) => {
        if (alive) throw e;
      },
    );
    return () => {
      alive = false;
    };
  }, [db]);
  return <LedgerContext value={{ db, data, refresh }}>{children}</LedgerContext>;
}

export function useLedger(): Ledger {
  const ledger = use(LedgerContext);
  if (!ledger) throw new Error('useLedger outside LedgerProvider');
  return ledger;
}
