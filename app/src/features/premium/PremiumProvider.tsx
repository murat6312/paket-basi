import { createContext, type ReactNode, use, useEffect, useState } from 'react';

import { canUse, type Entitlement, NO_SUBSCRIPTION, type PaidFeature, PAYWALL_ENABLED } from './plan';
import { getStore } from './store';

type Premium = {
  /** False while subscriptions are switched off: everything is open to everyone. */
  paywall: boolean;
  entitlement: Entitlement;
  setEntitlement: (e: Entitlement) => void;
  can: (feature: PaidFeature) => boolean;
};

const PremiumContext = createContext<Premium | null>(null);

export function PremiumProvider({ children }: { children: ReactNode }) {
  const [entitlement, setEntitlement] = useState<Entitlement>(NO_SUBSCRIPTION);
  useEffect(() => {
    let alive = true;
    // Offline or no store: the courier stays on the free tier until the store answers.
    getStore()
      ?.current()
      .then((e) => alive && setEntitlement(e))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const can = (feature: PaidFeature) => canUse(feature, entitlement);
  return <PremiumContext value={{ paywall: PAYWALL_ENABLED, entitlement, setEntitlement, can }}>{children}</PremiumContext>;
}

export function usePremium(): Premium {
  const premium = use(PremiumContext);
  if (!premium) throw new Error('usePremium outside PremiumProvider');
  return premium;
}
