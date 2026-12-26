import { auth } from './auth';
import { shell } from './shell';

export const messages = {
  zh: { ...shell.zh, ...auth.zh },
  en: { ...shell.en, ...auth.en },
};

export type Language = keyof typeof messages;
export type Messages = (typeof messages)[Language];
