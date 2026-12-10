import { useEffect, useState } from 'react';
import {
  CalendarDays,
  ChevronsLeft,
  ChevronsRight,
  CircleHelp,
  Home,
  LogOut,
  Menu,
  Moon,
  Star,
  Store,
  Sun,
  Tag,
  User,
  Wallet,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';

import logoMark from '@/assets/images/logo-mark.png';

import { useSidebarCollapsed } from '@/hooks/useSidebarCollapsed';
import { useNewBookingCount } from '@/hooks/useNewBookingCount';
import { useTheme } from '@/hooks/useTheme';
import { AppShellProps } from './types';
import { useAppShell } from './useAppShell';
import styles from './AppShell.module.css';

/** Returns up to two initials for the account avatar. */
function initialsOf(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'DN'
  );
}

type NavEntry = {
  to: string;
  label: string;
  icon: typeof Home;
  short?: string;
  secondary?: boolean;
};

/** Primary workspace links (above the divider). */
const NAV_MAIN: NavEntry[] = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/businesses', label: 'My Businesses', short: 'Businesses', icon: Store },
  // SERVICES-ONLY: label was 'Bookings & Orders' — restore when product businesses return
  { to: '/bookings-orders', label: 'Bookings', icon: CalendarDays },
  // `secondary` links live under "More" in the phone bottom bar.
  { to: '/coupons', label: 'Coupons / Offers', icon: Tag, secondary: true },
  { to: '/reviews', label: 'Reviews', icon: Star, secondary: true },
  { to: '/earnings', label: 'Earnings', icon: Wallet },
];

/** Account link, below the divider. */
const NAV_ACCOUNT: NavEntry = {
  to: '/profile',
  label: 'Account / Profile',
  icon: User,
  secondary: true,
};

/** Help link, set apart with extra space above it. */
const NAV_HELP: NavEntry = {
  to: '/support',
  label: 'Help & Support',
  icon: CircleHelp,
  secondary: true,
};

/** DNX brand mark — the navy "D" app icon with the growth-chart cue. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      className={className}
      src={logoMark}
      alt=""
      aria-hidden="true"
      draggable={false}
      style={{ objectFit: 'contain' }}
    />
  );
}

/**
 * Frame shared by every signed-in provider screen: a fixed blue-gradient sidebar for
 * app navigation and account controls (collapsible to an icon-only rail), a
 * sticky per-page top bar (back + notifications + profile), an optional
 * section rail, and the light content area. On narrow screens the sidebar
 * becomes a top bar.
 */
export function AppShell({ children, rail, header }: AppShellProps) {
  const { user, logout } = useAppShell();
  const { theme, toggleTheme } = useTheme();
  const { collapsed, toggleCollapsed } = useSidebarCollapsed();
  const name = user?.fullName ?? 'DNX';
  const newBookings = useNewBookingCount();
  const [moreOpen, setMoreOpen] = useState(false);
  const [typing, setTyping] = useState(false);

  // Phones: the bottom bar steps aside while a field is focused (the on-screen
  // keyboard would otherwise push it up over the field being typed in).
  useEffect(() => {
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
    const onIn = (e: FocusEvent) => isField(e.target) && setTyping(true);
    const onOut = () => setTyping(false);
    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);
    return () => {
      document.removeEventListener('focusin', onIn);
      document.removeEventListener('focusout', onOut);
    };
  }, []);

  const renderNavLink = ({ to, label, short, icon: Icon, secondary }: NavEntry) => {
    // New bookings waiting for the provider to confirm.
    const badge = to === '/bookings-orders' ? newBookings : 0;
    return (
      <NavLink
        key={to}
        to={to}
        onClick={() => setMoreOpen(false)}
        className={({ isActive }) =>
          `${styles.navItem} ${isActive ? styles.navItemActive : ''} ${secondary ? styles.navSecondary : ''}`
        }
        title={collapsed ? label : undefined}
        aria-label={badge > 0 ? `${label}, ${badge} new` : collapsed ? label : undefined}
        data-tooltip={label}
      >
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
        <span className={styles.navLabel}>
          <span className={short ? styles.labelFull : undefined}>{label}</span>
          {short && <span className={styles.labelShort}>{short}</span>}
        </span>
        {badge > 0 && (
          <span className={styles.navBadge} aria-hidden="true">
            <span className={styles.navBadgeText}>{badge > 99 ? '99+' : badge} new</span>
            <span className={styles.navBadgeDot}>{badge > 9 ? '9+' : badge}</span>
          </span>
        )}
      </NavLink>
    );
  };

  // General screens (dashboard, support, etc.) have no top bar at all — it
  // only appears on pages that supply their own `header` (e.g. a specific
  // business's detail page), with no back button on it either way.
  const topBar = header && (
    <header className={styles.topbar}>
      <div className={styles.headerBox}>{header}</div>
    </header>
  );

  return (
    <div
      className={`${styles.shell} ${collapsed ? styles.shellCollapsed : ''} ${typing ? styles.shellTyping : ''}`}
    >
      <aside className={`${styles.sidebar} ${collapsed ? styles.sidebarCollapsed : ''}`}>
        <span className={styles.sidebarBg} aria-hidden="true" />
        <Link className={styles.brand} to="/dashboard">
          <LogoMark className={styles.logo} />
          <span className={styles.brandText}>
            <span className={styles.wordmark}>DNX Marketplace</span>
            <span className={styles.wordmarkSub}>Provider Portal</span>
          </span>
        </Link>

        <nav className={styles.nav} aria-label="Main">
          {NAV_MAIN.map(renderNavLink)}
          <hr className={styles.navDivider} aria-hidden="true" />
          {renderNavLink(NAV_ACCOUNT)}
          <span className={styles.navSpacer} aria-hidden="true" />
          {renderNavLink(NAV_HELP)}
          {/* Phones only: the secondary links open from here. */}
          <button
            type="button"
            className={`${styles.navItem} ${styles.moreBtn} ${moreOpen ? styles.navItemActive : ''}`}
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            aria-controls="shell-more"
          >
            <Menu size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className={styles.navLabel}>More</span>
          </button>
        </nav>

        {moreOpen && (
          <>
            <button
              type="button"
              className={styles.moreScrim}
              aria-label="Close menu"
              onClick={() => setMoreOpen(false)}
            />
            <div id="shell-more" className={styles.moreSheet} role="menu">
              {[...NAV_MAIN, NAV_ACCOUNT, NAV_HELP].filter((n) => n.secondary).map(renderNavLink)}
            </div>
          </>
        )}

        <div className={styles.account}>
          {user?.avatarUrl ? (
            <img className={styles.avatarImg} src={user.avatarUrl} alt="" aria-hidden="true" />
          ) : (
            <span className={styles.avatar} aria-hidden="true">
              {initialsOf(name)}
            </span>
          )}
          <span className={styles.accountText}>
            <span className={styles.accountName} title={name}>
              {name}
            </span>
            {user?.email && (
              <span className={styles.accountEmail} title={user.email}>
                {user.email}
              </span>
            )}
          </span>
          <button
            className={styles.themeToggle}
            onClick={toggleTheme}
            type="button"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? (
              <Sun size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Moon size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
          <button
            className={styles.logout}
            onClick={logout}
            type="button"
            aria-label="Log out"
            title="Log out"
          >
            <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </aside>

      <button
        type="button"
        className={`${styles.collapseToggle} ${collapsed ? styles.collapseToggleCollapsed : ''}`}
        onClick={toggleCollapsed}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? (
          <ChevronsRight size={16} strokeWidth={2.25} aria-hidden="true" />
        ) : (
          <ChevronsLeft size={16} strokeWidth={2.25} aria-hidden="true" />
        )}
      </button>

      {rail ? (
        <div className={styles.withRail}>
          <div className={styles.rail}>{rail}</div>
          <main className={styles.content}>
            {topBar}
            <div className={styles.contentInner}>{children}</div>
          </main>
        </div>
      ) : (
        <main className={styles.content}>
          {topBar}
          <div className={styles.contentInner}>{children}</div>
        </main>
      )}
    </div>
  );
}
