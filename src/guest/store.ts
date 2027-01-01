import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { createSeedData, GUEST_DATA_VERSION, guestDataSchema, type GuestAdvice, type GuestCat, type GuestConversation, type GuestData, type GuestRecord } from './data';

export const GUEST_STORAGE_KEY = 'cat-care-guest';

interface GuestState extends GuestData {
  saveCat: (cat: GuestCat) => void;
  removeCat: (catId: string) => void;
  saveRecord: (record: GuestRecord) => void;
  removeRecord: (recordId: string) => void;
  saveAdvice: (advice: GuestAdvice) => void;
  saveConversation: (conversation: GuestConversation) => void;
  restoreDemoData: () => void;
}

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((existing) => existing.id === item.id)
    ? items.map((existing) => (existing.id === item.id ? item : existing))
    : [...items, item];
}

export function createGuestStore(storage: () => StateStorage) {
  return create<GuestState>()(
    persist(
      (set) => ({
        ...createSeedData(),
        saveCat: (cat) => set((state) => ({ cats: upsert(state.cats, cat) })),
        removeCat: (catId) =>
          set((state) => ({
            cats: state.cats.filter((cat) => cat.id !== catId),
            records: state.records.filter((record) => record.catId !== catId),
            advices: state.advices.filter((advice) => advice.catId !== catId),
            conversations: state.conversations.filter((conversation) => conversation.catId !== catId),
          })),
        saveRecord: (record) => set((state) => ({ records: upsert(state.records, record) })),
        removeRecord: (recordId) =>
          set((state) => ({
            records: state.records
              .filter((record) => record.id !== recordId)
              .map((record) =>
                record.type === 'visit' && record.bloodworkRecordId === recordId
                  ? { ...record, bloodworkRecordId: null }
                  : record,
              ),
          })),
        saveAdvice: (advice) => set((state) => ({ advices: [advice, ...state.advices] })),
        saveConversation: (conversation) =>
          set((state) => ({ conversations: upsert(state.conversations, conversation) })),
        restoreDemoData: () => set(createSeedData()),
      }),
      {
        name: GUEST_STORAGE_KEY,
        version: GUEST_DATA_VERSION,
        storage: createJSONStorage(storage),
        migrate: () => createSeedData(),
        merge: (persisted, current) => {
          const parsed = guestDataSchema.safeParse(persisted);
          return parsed.success ? { ...current, ...parsed.data } : current;
        },
      },
    ),
  );
}

export const useGuestStore = createGuestStore(() => localStorage);
