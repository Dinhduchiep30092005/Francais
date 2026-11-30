import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ChartColumn, CircleHelp, Crown, LogOut, Settings, Target, User } from 'lucide-react';
import { logout, useAuth } from '../lib/auth';
import { useStore, type Profile } from '../lib/store';
import { cx } from '../lib/cx';
import ConfirmDialog from './ConfirmDialog';
import s from './Nav.module.css';
import ui from './ui.module.css';

export function Avatar({ profile, fallback, large }: { profile: Profile; fallback: string; large?: boolean }) {
  const className = cx(s.avatar, large && s.avatarLarge);
  if (profile.photo) return <img src={profile.photo} alt="" className={className} />;
  return <span className={className}>{(profile.name || fallback).charAt(0).toUpperCase()}</span>;
}

interface Props {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export default function UserMenu({ open, onToggle, onClose }: Props) {
  const { t } = useTranslation('nav');
  const navigate = useNavigate();
  const profile = useStore((state) => state.profile);
  const target = useStore((state) => state.exam.target);
  const user = useAuth((state) => state.user);
  const [confirming, setConfirming] = useState(false);
  const name = profile.name || user?.name || user?.email || t('sampleName');

  const go = (tab: string) => {
    onClose();
    navigate(`/account/${tab}`);
  };

  const items = [
    { tab: 'profile', icon: User, label: t('uProfile') },
    { tab: 'goal', icon: Target, label: t('uGoal'), meta: target },
    { tab: 'progress', icon: ChartColumn, label: t('uProgress') },
    { tab: 'plan', icon: Crown, label: t('uPlan'), meta: t('planFree') },
    { tab: 'settings', icon: Settings, label: t('uSettings') },
    { tab: 'help', icon: CircleHelp, label: t('uHelp') },
  ];

  return (
    <div className={s.menuRoot}>
      <button
        type="button"
        className={s.iconBtn}
        aria-label={t('account')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={onToggle}
      >
        <Avatar profile={profile} fallback={name} />
      </button>
      {open && (
        <div className={`${s.pop} ${s.userPop}`} role="menu">
          <div className={s.userHead}>
            <Avatar profile={profile} fallback={name} large />
            <div>
              <div className={s.userName}>{name}</div>
              <div className={s.userMail}>{user?.email}</div>
            </div>
          </div>
          <div className={s.plan}>
            <div>
              <div className={s.planLabel}>{t('plan')}</div>
              <div className={s.planName}>{t('planFree')}</div>
            </div>
            <button type="button" className={cx(ui.btn, ui.upgrade)} onClick={() => go('plan')}>
              {t('upgrade')}
            </button>
          </div>
          {items.map(({ tab, icon: Icon, label, meta }) => (
            <button key={tab} type="button" role="menuitem" className={s.userItem} onClick={() => go(tab)}>
              <Icon size={18} aria-hidden="true" />
              {label}
              {meta && <span className={s.userMeta}>{meta}</span>}
            </button>
          ))}
          <button
            type="button"
            role="menuitem"
            className={cx(s.userItem, s.logout)}
            onClick={() => {
              onClose();
              setConfirming(true);
            }}
          >
            <LogOut size={18} aria-hidden="true" />
            {t('uLogout')}
          </button>
        </div>
      )}
      {confirming && (
        <ConfirmDialog
          title={t('logoutQ')}
          body={t('logoutHint')}
          cancelLabel={t('cancel')}
          confirmLabel={t('uLogout')}
          danger
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            logout().catch(console.error);
          }}
        />
      )}
    </div>
  );
}
