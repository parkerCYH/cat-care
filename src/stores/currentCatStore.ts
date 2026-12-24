import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface CurrentCatState {
  /** Persisted to localStorage. Null until a cat has been resolved/selected at least once. */
  currentCatId: string | null;
  setCurrentCatId: (id: string) => void;
}

export const useCurrentCatStore = create<CurrentCatState>()(
  persist(
    (set) => ({
      currentCatId: null,
      setCurrentCatId: (id: string) => set({ currentCatId: id }),
    }),
    {
      name: 'cat-care-current-cat',
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
