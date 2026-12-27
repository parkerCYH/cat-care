import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { messages, type Language } from "./messages";

interface LanguageState {
  chosenLanguage: Language | null;
  chooseLanguage: (language: Language) => void;
}

const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      chosenLanguage: null,
      chooseLanguage: (language) => set({ chosenLanguage: language }),
    }),
    {
      name: "cat-care-language",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

function systemLanguage(): Language {
  return navigator.language.toLowerCase().startsWith("zh") ? "zh" : "en";
}

function resolveLanguage(state: LanguageState): Language {
  return state.chosenLanguage ?? systemLanguage();
}

function applyDocumentLanguage(state: LanguageState) {
  document.documentElement.lang =
    resolveLanguage(state) === "zh" ? "zh-Hant" : "en";
}

applyDocumentLanguage(useLanguageStore.getState());
useLanguageStore.subscribe(applyDocumentLanguage);

export function useLanguage() {
  return useLanguageStore(resolveLanguage);
}

export function useChooseLanguage() {
  return useLanguageStore((state) => state.chooseLanguage);
}

export function useMessages() {
  return messages[useLanguage()];
}

export function subscribeLanguage(listener: () => void) {
  return useLanguageStore.subscribe(listener);
}

export function getLanguage() {
  return resolveLanguage(useLanguageStore.getState());
}

export function getMessages() {
  return messages[resolveLanguage(useLanguageStore.getState())];
}
