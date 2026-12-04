import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { User } from '../types';

export type AppView =
  | 'home'
  | 'materials'
  | 'compare'
  | 'book'
  | 'confirmation'
  | 'dashboard'
  | 'bookings'
  | 'track'
  | 'profile'
  | 'admin'
  | 'login'
  | 'register';

interface NavbarProps {
  currentView: AppView;
  user: User | null;
  onNavigate: (view: AppView, anchor?: string) => void;
  onLogout: () => void;
}

export function Navbar({ currentView, user, onNavigate, onLogout }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (view: AppView, anchor?: string) => {
    setMobileOpen(false);
    onNavigate(view, anchor);
  };

  const navItems: Array<{ label: string; view: AppView; anchor?: string }> = [
    { label: 'Home', view: 'home' },
    { label: 'Materials', view: 'materials' },
    { label: 'Compare', view: 'compare' },
    { label: 'Track', view: user ? 'track' : 'login' },
    { label: 'About', view: 'home', anchor: 'about-section' },
  ];

  const primaryActionLabel = user
    ? user.role === 'admin'
      ? 'Admin Console'
      : 'My Dashboard'
    : 'Sign In';

  const primaryActionTarget: AppView = user
    ? user.role === 'admin'
      ? 'admin'
      : 'dashboard'
    : 'login';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick('home')}
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
        >
          Build<span className="text-orange-600">Compare</span>
        </button>

        {/* Zone 2: Concise single-line text navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          {navItems.map((item) => {
            const isActive =
              !item.anchor &&
              (currentView === item.view ||
                (item.view === 'track' &&
                  ['dashboard', 'bookings', 'track', 'profile'].includes(currentView)));
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleLinkClick(item.view, item.anchor)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600 ${
                  isActive ? 'text-slate-900 font-semibold' : ''
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-orange-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action on desktop + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLinkClick(primaryActionTarget)}
            className="hidden md:inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-600 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            {primaryActionLabel}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden hover:bg-slate-50"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-2">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleLinkClick(item.view, item.anchor)}
                className="flex min-h-11 items-center rounded-lg px-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              >
                {item.label}
              </button>
            ))}
            <div className="my-2 border-t border-slate-200" />
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleLinkClick(primaryActionTarget)}
                  className="flex min-h-11 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white"
                >
                  {primaryActionLabel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onLogout();
                  }}
                  className="flex min-h-11 items-center justify-center rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleLinkClick('login')}
                  className="flex min-h-11 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => handleLinkClick('register')}
                  className="flex min-h-11 items-center justify-center rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-800"
                >
                  Register
                </button>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
