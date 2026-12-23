import Constants from 'expo-constants';

/** The app's name; it is written only in app.json. */
export const APP_NAME = Constants.expoConfig?.name ?? '';
export const APP_VERSION = Constants.expoConfig?.version ?? '';

/** Where "Sorun bildir" writes to. While it is empty the report opens in the share menu. */
export const CONTACT_EMAIL = '';
