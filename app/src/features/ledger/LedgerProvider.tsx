import * as SplashScreen from 'expo-splash-screen';
import { type SQLiteDatabase, useSQLiteContext } from 'expo-sqlite';
import { createContext, type ReactNode, use, useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { applyTheme } from '@/features/appearance';
import { noteOpening } from '@/features/review';
import { DAY_END, type Day, setDayEnd, today, untilDayEnds } from '@/lib/dates';

import { type LedgerData, loadAll } from './db';

/** `now` is today; screens take it from here, so they move on when the day ends while the app is open. */
type Ledger = { db: SQLiteDatabase; data: LedgerData | null; now: Day; refresh: () => Promise<void> };

const LedgerContext = createContext<Ledger | null>(null);

/** The hour at which the courier's day ends ("Günüm kaçta biter?"). */
export const DAY_END_SETTING = 'gun_sonu';
export const readDayEnd = (settings: Record<string, string>) => Number(settings[DAY_END_SETTING] ?? DAY_END);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [data, setData] = useState<LedgerData | null>(null);
  const [now, setNow] = useState<Day>(today);
  const [error, setError] = useState<Error | null>(null);
  // Thrown while drawing, so that the error screen takes over.
  if (error) throw error;

  const show = useCallback((d: LedgerData) => {
    setDayEnd(readDayEnd(d.settings));
    applyTheme(d.settings);
    setNow(today());
    setData(d);
  }, []);
  const refresh = useCallback(async () => show(await loadAll(db)), [db, show]);
  useEffect(() => {
    let alive = true;
    loadAll(db).then(
      (d) => alive && show(d),
      // The database closes under a running query when the system rebuilds the screen (a new font size or display size).
      (e) => alive && setError(e instanceof Error ? e : new Error(String(e))),
    );
    return () => {
      alive = false;
    };
  }, [db, show]);

  const dayEnd = data ? readDayEnd(data.settings) : DAY_END;
  useEffect(() => {
    // Couriers leave the app open for days: the date moves on when the day ends, and again when the app comes back,
    // since the phone may have slept through that moment.
    const timer = setTimeout(() => setNow(today()), untilDayEnds(new Date()) + 1000);
    const front = AppState.addEventListener('change', (state) => state === 'active' && setNow(today()));
    return () => {
      clearTimeout(timer);
      front.remove();
    };
  }, [now, dayEnd]);

  // The opening picture stays until the ledger and its theme are there; without it an empty light screen flashed by.
  const ready = data != null;
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  useEffect(() => {
    noteOpening(db, now).catch(() => {});
  }, [db, now]);

  return <LedgerContext value={{ db, data, now, refresh }}>{children}</LedgerContext>;
}

export function useLedger(): Ledger {
  const ledger = use(LedgerContext);
  if (!ledger) throw new Error('useLedger outside LedgerProvider');
  return ledger;
}
