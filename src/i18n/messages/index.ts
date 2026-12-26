import { auth } from './auth';
import { common } from './common';
import { shell } from './shell';
import { weight } from './weight';

export const messages = {
  zh: { ...shell.zh, ...auth.zh, ...common.zh, ...weight.zh },
  en: { ...shell.en, ...auth.en, ...common.en, ...weight.en },
};

export type Language = keyof typeof messages;
export type Messages = (typeof messages)[Language];
