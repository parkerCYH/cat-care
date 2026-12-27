import { useState, type MouseEvent } from 'react';
import { isGuestMode } from '@/lib/guestMode';

export function useLoginRequired() {
  const [isLoginRequiredOpen, setOpen] = useState(false);

  return {
    isLoginRequiredOpen,
    closeLoginRequired: () => setOpen(false),
    requireLogin: (action?: () => void) => (event: MouseEvent) => {
      if (!isGuestMode) return action?.();
      event.preventDefault();
      setOpen(true);
    },
  };
}
