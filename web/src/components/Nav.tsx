import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import { Clock, House } from 'lucide-react';
import { SKILLS, SKILL_ICON, skillVars } from '../lib/skills';
import { currentStreak } from '../lib/stats';
import { useStore } from '../lib/store';
import LangMenu from './LangMenu';
import NotifMenu from './NotifMenu';
import UserMenu from './UserMenu';
import { useDismiss } from './useDismiss';
import s from './Nav.module.css';

type MenuName = 'lang' | 'notif' | 'user';

function Logo() {
  return (
    <Link to="/" className={s.logo} aria-label="Palier">
      <svg width={36} height={36} viewBox="0 0 64 64" aria-hidden="true">
        <rect className={s.logoCircle} width="64" height="64" rx="32" fill="#14213D" />
        <rect className={s.logoInk} x="17" y="13" width="9" height="38" rx="2" fill="#FFFFFF" />
        <rect className={s.logoInk} x="28" y="13" width="14" height="8" rx="2" fill="#FFFFFF" />
        <rect x="28" y="23" width="20" height="8" rx="2" fill="#7F96E6" />
        <rect x="28" y="33" width="12" height="6" rx="2" fill="#FF7A45" />
      </svg>
      <span className={s.word}>Palier</span>
    </Link>
  );
}

export default function Nav() {
  const { t } = useTranslation();
  const attempts = useStore((state) => state.attempts);
  const [menu, setMenu] = useState<MenuName | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setMenu(null), []);
  useDismiss(root, menu !== null, close);

  const toggle = (name: MenuName) => () => setMenu((current) => (current === name ? null : name));

  return (
    <header className={s.nav}>
      <div className={s.inner} ref={root}>
        <Logo />
        <span className={s.divider} />
        <NavLink to="/" end className={s.link} aria-label={t('nav:overview')}>
          <House size={18} aria-hidden="true" />
          <span className={s.linkLabel}>{t('nav:overview')}</span>
        </NavLink>
        <span className={s.divider} />
        <nav className={s.skills} aria-label={t('skill')}>
          {SKILLS.map((skill) => {
            const Icon = SKILL_ICON[skill];
            return (
              <NavLink
                key={skill}
                to={`/${skill.toLowerCase()}`}
                className={s.skillTab}
                style={skillVars(skill)}
                aria-label={t(`nav:${skill}`)}
                title={t(`nav:${skill}`)}
              >
                <Icon size={18} aria-hidden="true" />
                <span className={s.skillLabel}>{t(`nav:${skill}`)}</span>
              </NavLink>
            );
          })}
        </nav>
        <span className={s.divider} />
        <NavLink to="/history" className={s.link} aria-label={t('nav:history')}>
          <Clock size={18} aria-hidden="true" />
          <span className={s.linkLabel}>{t('nav:history')}</span>
        </NavLink>
        <div className={s.right}>
          <span className={s.streak} title={t('nav:streak')}>
            <span aria-hidden="true">🔥</span> {currentStreak(attempts)}
          </span>
          <LangMenu open={menu === 'lang'} onToggle={toggle('lang')} onClose={close} />
          <NotifMenu open={menu === 'notif'} onToggle={toggle('notif')} onClose={close} />
          <UserMenu open={menu === 'user'} onToggle={toggle('user')} onClose={close} />
        </div>
      </div>
    </header>
  );
}
