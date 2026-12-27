export const GUEST_BASE_PATH = '/demo';

export const GUEST_USER = { id: 'guest-user', name: 'Guest', email: 'guest@example.com', image: null };

export const isGuestMode =
  typeof window !== 'undefined' &&
  (window.location.pathname === GUEST_BASE_PATH ||
    window.location.pathname.startsWith(`${GUEST_BASE_PATH}/`));
