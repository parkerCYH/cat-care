import { useMessages } from '@/i18n/language';
import { useState } from 'react';
import { NavLink, Outlet, ScrollRestoration } from 'react-router-dom';
import { CatSwitcher } from './CatSwitcher';
import { SettingsDialog } from '@/components/SettingsDialog';
import { navItems } from '@/routes/navConfig';
import { signOut } from '@/lib/session';
import { isGuestMode } from '@/lib/guestMode';

/**
 * Hamburger-menu shell (issue #4 resolution): sticky top bar (48–56px) with the cat
 * switcher on the left and a hamburger icon on the right (>=48px touch target); no
 * bottom tab bar. Menu items open in a full-height slide-over panel.
 */
export function AppLayout() {
  const messages = useMessages();
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-gray-100 bg-white px-4">
        <CatSwitcher />
        <button
          type="button"
          aria-label={messages.layout.openMenu}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
          className="flex h-12 w-12 items-center justify-center text-2xl"
        >
          ☰
        </button>
      </header>

      {isGuestMode && (
        <div className="flex items-center justify-between gap-3 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          <p>{messages.layout.guestNotice}</p>
          <a href="/login" className="shrink-0 py-2 font-medium underline">
            {messages.layout.guestBackToLogin}
          </a>
        </div>
      )}

      {menuOpen && (
        <div className="fixed inset-0 z-30">
          <button
            type="button"
            aria-label={messages.layout.closeMenu}
            className="absolute inset-0 bg-black/40"
            onClick={() => setMenuOpen(false)}
          />
          <nav className="absolute right-0 top-0 h-full w-64 max-w-[80vw] bg-white p-4 shadow-xl">
            <ul className="flex flex-col gap-1">
              {navItems.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `block min-h-[48px] rounded-lg px-3 py-3 text-sm font-medium ${
                        isActive ? 'bg-gray-100 text-gray-900' : 'text-gray-700'
                      }`
                    }
                  >
                    {messages.nav[item.key]}
                  </NavLink>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setSettingsOpen(true);
              }}
              className="mt-1 block min-h-[48px] w-full rounded-lg px-3 py-3 text-left text-sm font-medium text-gray-700"
            >
              {messages.settings.title}
            </button>
            {!isGuestMode && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  signOut().catch(() => window.alert(messages.layout.signOutFailed));
                }}
                className="mt-4 block min-h-[48px] w-full rounded-lg px-3 py-3 text-left text-sm font-medium text-red-600"
              >
                {messages.layout.signOut}
              </button>
            )}
          </nav>
        </div>
      )}

      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}

      <main className="flex-1">
        <Outlet />
        <ScrollRestoration />
      </main>
    </div>
  );
}
