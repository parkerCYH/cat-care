import { shell } from './shell';

export const messages = {
  zh: shell.zh,
  en: shell.en,
};

export type Language = keyof typeof messages;
