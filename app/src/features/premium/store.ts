// The app's only door to the app stores' billing. Screens talk to this interface, never to a billing SDK,
// so adding the SDK later means writing one adapter here (docs/abonelik.md lists the steps).

import type { Entitlement } from './plan';

export type Offer = {
  id: string;
  period: 'ay' | 'yil';
  /** Price as the store formats it for the courier's country, for example "₺79,99". */
  priceText: string;
  /** Length of the free trial in days; 0 when there is none. */
  trialDays: number;
};

export type Store = {
  /** What can be bought right now; empty when the store cannot be reached. */
  offers(): Promise<Offer[]>;
  /** The subscription state the store knows for this device's account. */
  current(): Promise<Entitlement>;
  /** Opens the store's own purchase sheet. Rejects when the courier cancels or the purchase fails. */
  purchase(offerId: string): Promise<Entitlement>;
  /** Brings back a subscription bought earlier, for example after reinstalling. */
  restore(): Promise<Entitlement>;
};

/** null until a billing SDK is installed and store products exist: nothing can be bought in this build. */
export function getStore(): Store | null {
  return null;
}
