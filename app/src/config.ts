import Constants from 'expo-constants';
import { Platform } from 'react-native';

import yayinci from './legal/yayinci.json';

/** The app's name; it is written only in app.json. */
export const APP_NAME = Constants.expoConfig?.name ?? '';
export const APP_VERSION = Constants.expoConfig?.version ?? '';

/** Where "Sorun bildir" writes to. While it is empty the report opens in the share menu. */
export const CONTACT_EMAIL: string = yayinci.eposta;

/** The number App Store Connect gives the app; until it is known the iPhone has no store page to open. */
const APP_STORE_ID: string = '';
const PLAY_ID = Constants.expoConfig?.android?.package;

/** The app's page in the phone's own store: to send to a friend, and to write a review on. */
export const STORE_PAGE = Platform.select({
  ios: APP_STORE_ID ? { link: `https://apps.apple.com/app/id${APP_STORE_ID}`, review: `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review` } : null,
  // The browser version is only for trying the app.
  web: null,
  default: { link: `https://play.google.com/store/apps/details?id=${PLAY_ID}`, review: `market://details?id=${PLAY_ID}` },
});
