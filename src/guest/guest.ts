import { AXIOS_INSTANCE } from '@/api/mutator';
import { getLanguage } from '@/i18n/language';
import { createGuestAdapter } from './adapter';
import { useGuestStore } from './store';

export function startGuestMode() {
  AXIOS_INSTANCE.defaults.adapter = createGuestAdapter(useGuestStore, getLanguage);
}

export function restoreGuestData() {
  useGuestStore.getState().restoreDemoData();
}
