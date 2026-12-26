import { auth } from "./auth";
import { blood } from "./blood";
import { bowel } from "./bowel";
import { cats } from "./cats";
import { common } from "./common";
import { fluid } from "./fluid";
import { shell } from "./shell";
import { vomit } from "./vomit";
import { weight } from "./weight";

export const messages = {
  zh: {
    ...shell.zh,
    ...auth.zh,
    ...blood.zh,
    ...bowel.zh,
    ...cats.zh,
    ...common.zh,
    ...fluid.zh,
    ...vomit.zh,
    ...weight.zh,
  },
  en: {
    ...shell.en,
    ...auth.en,
    ...blood.en,
    ...bowel.en,
    ...cats.en,
    ...common.en,
    ...fluid.en,
    ...vomit.en,
    ...weight.en,
  },
};

export type Language = keyof typeof messages;
export type Messages = (typeof messages)[Language];
