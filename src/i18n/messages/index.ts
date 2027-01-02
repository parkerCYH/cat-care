import { auth } from "./auth";
import { blood } from "./blood";
import { browse } from "./browse";
import { bowel } from "./bowel";
import { cats } from "./cats";
import { common } from "./common";
import { feeding } from "./feeding";
import { fluid } from "./fluid";
import { landing } from "./landing";
import { privacy } from "./privacy";
import { shell } from "./shell";
import { summary } from "./summary";
import { visit } from "./visit";
import { vomit } from "./vomit";
import { weight } from "./weight";

export const messages = {
  zh: {
    ...shell.zh,
    ...summary.zh,
    ...auth.zh,
    ...blood.zh,
    ...bowel.zh,
    ...browse.zh,
    ...cats.zh,
    ...common.zh,
    ...feeding.zh,
    ...fluid.zh,
    ...landing.zh,
    ...privacy.zh,
    ...visit.zh,
    ...vomit.zh,
    ...weight.zh,
  },
  en: {
    ...shell.en,
    ...summary.en,
    ...auth.en,
    ...blood.en,
    ...bowel.en,
    ...browse.en,
    ...cats.en,
    ...common.en,
    ...feeding.en,
    ...fluid.en,
    ...landing.en,
    ...privacy.en,
    ...visit.en,
    ...vomit.en,
    ...weight.en,
  },
};

export type Language = keyof typeof messages;
export type Messages = (typeof messages)[Language];
