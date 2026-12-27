import { AXIOS_INSTANCE } from '@/api/mutator';
import { queryClient } from '@/api/queryClient';
import { getLanguage, subscribeLanguage } from '@/i18n/language';
import { createGuestAdapter } from './adapter';
import { useGuestStore } from './store';

export { GuestChatQuestions } from './GuestChatQuestions';
export { GuestBloodworkPhoto } from './GuestBloodworkPhoto';
export { GuestHealthAdviceResult } from './GuestHealthAdviceResult';
export { GuestSampleNotice } from './GuestSampleNotice';

export function startGuestMode() {
  AXIOS_INSTANCE.defaults.adapter = createGuestAdapter(useGuestStore, getLanguage);
  subscribeLanguage(() => void queryClient.invalidateQueries());
}

export function restoreGuestData() {
  useGuestStore.getState().restoreDemoData();
}
