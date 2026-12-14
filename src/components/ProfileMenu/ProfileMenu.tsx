import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, User } from 'lucide-react';

import { useAppShell } from '@/components/AppShell/useAppShell';

import styles from './ProfileMenu.module.css';

function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'S'
  );
}

/**
 * Top-bar profile chip (avatar, name, arrow). The arrow opens a small menu — the account page
 * and Log out — instead of navigating straight away. The panel is fixed-positioned from the
 * button, like the notification bell's, so it opens right below the chip wherever it sits.
 */
interface ProfileMenuProps {
  /** Smaller avatar and text, for the slim sticky top bars. Default matches the page headers. */
  compact?: boolean;
}

export function ProfileMenu({ compact = false }: ProfileMenuProps) {
  const { user, logout } = useAppShell();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ right: number; top: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      setPos({ right: Math.max(12, window.innerWidth - r.right), top: r.bottom + 10 });
    }
    setOpen((o) => !o);
  };

  const name = user?.fullName ?? 'Saral';

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        ref={btnRef}
        type="button"
        className={`${styles.chip} ${compact ? styles.compact : ''} ${open ? styles.chipOpen : ''}`}
        onClick={toggle}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {user?.avatarUrl ? (
          <img className={styles.avatarImg} src={user.avatarUrl} alt="" aria-hidden="true" />
        ) : (
          <span className={styles.avatar} aria-hidden="true">
            {initialsOf(name)}
          </span>
        )}
        {user?.fullName && <span className={styles.name}>{user.fullName}</span>}
        <ChevronDown size={16} aria-hidden="true" className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} />
      </button>

      {open && (
        <div className={styles.panel} role="menu" style={pos ? { right: pos.right, top: pos.top } : undefined}>
          <div className={styles.who}>
            <span className={styles.whoName} title={name}>
              {name}
            </span>
            {user?.email && (
              <span className={styles.whoEmail} title={user.email}>
                {user.email}
              </span>
            )}
          </div>
          <button
            type="button"
            role="menuitem"
            className={styles.item}
            onClick={() => {
              setOpen(false);
              navigate('/profile');
            }}
          >
            <User size={16} aria-hidden="true" />
            Account / Profile
          </button>
          <button
            type="button"
            role="menuitem"
            className={`${styles.item} ${styles.itemDanger}`}
            onClick={() => {
              setOpen(false);
              logout();
            }}
          >
            <LogOut size={16} aria-hidden="true" />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
