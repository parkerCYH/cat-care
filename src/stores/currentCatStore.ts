import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { isGuestMode } from '@/lib/guestMode';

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
      name: isGuestMode ? 'cat-care-guest-current-cat' : 'cat-care-current-cat',
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
