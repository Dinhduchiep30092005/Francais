import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Bell, Calendar, Pencil, RefreshCw, Sparkles, Trophy } from 'lucide-react';
import { cx } from '../lib/cx';
import { buildNotifications, type Notif, type NotifType } from '../lib/notifications';
import { useStore } from '../lib/store';
import { formatDate } from '../lib/time';
import s from './Nav.module.css';

const ICONS: Record<NotifType, { icon: typeof Bell; color: string; background: string }> = {
  grade: { icon: Pencil, color: 'var(--color-skill-ee-main)', background: 'var(--color-skill-ee-tint)' },
  milestone: { icon: Trophy, color: 'var(--color-success)', background: 'var(--color-success-tint)' },
  reminder: { icon: Bell, color: 'var(--color-primary)', background: 'var(--color-primary-tint)' },
  countdown: { icon: Calendar, color: 'var(--color-danger)', background: 'var(--color-danger-tint)' },
  content: { icon: Sparkles, color: 'var(--color-skill-eo-main)', background: 'var(--color-skill-eo-tint)' },
  review: { icon: RefreshCw, color: 'var(--color-skill-co-main)', background: 'var(--color-skill-co-tint)' },
};

interface Props {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export default function NotifMenu({ open, onToggle, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const attempts = useStore((state) => state.attempts);
  const exam = useStore((state) => state.exam);
  const settings = useStore((state) => state.settings);
  const read = useStore((state) => state.notifRead);
  const markRead = useStore((state) => state.markRead);
  const [unreadOnly, setUnreadOnly] = useState(false);

  // i18n.language is a dependency because t() is what renders each title.
  const items = useMemo(
    () => buildNotifications(attempts, exam, settings, t),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [attempts, exam, settings, t, i18n.language],
  );
  const isUnread = (item: Notif) => !read.includes(item.id);
  const unread = items.filter(isUnread);
  const shown = unreadOnly ? unread : items;

  const openItem = (item: Notif) => {
    markRead([item.id]);
    onClose();
    navigate(item.to);
  };

  return (
    <div className={s.menuRoot}>
      <button
        type="button"
        className={s.iconBtn}
        aria-label={unread.length > 0 ? `${unread.length} · ${t('nav:notif')}` : t('nav:notif')}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={onToggle}
      >
        <Bell size={20} aria-hidden="true" />
        {unread.length > 0 && <span className={s.badge}>{unread.length}</span>}
      </button>
      {open && (
        <div className={`${s.pop} ${s.notifPop}`}>
          <div className={s.popHead}>
            <span className={s.popTitle}>{t('nav:notif')}</span>
            <button type="button" className={s.textBtn} onClick={() => markRead(items.map((item) => item.id))}>
              {t('nav:markAll')}
            </button>
          </div>
          <div className={s.tabs} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={!unreadOnly}
              className={s.tab}
              onClick={() => setUnreadOnly(false)}
            >
              {t('nav:allTab')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={unreadOnly}
              className={s.tab}
              onClick={() => setUnreadOnly(true)}
            >
              {t('nav:unreadTab')} ({unread.length})
            </button>
          </div>
          <div className={s.notifList}>
            {shown.length === 0 && (
              <p style={{ padding: 24, textAlign: 'center', color: 'var(--color-muted)' }}>{t('nav:allRead')}</p>
            )}
            {shown.map((item) => {
              const { icon: Icon, color, background } = ICONS[item.type];
              return (
                <button
                  key={item.id}
                  type="button"
                  className={cx(s.notif, isUnread(item) && s.notifUnread)}
                  onClick={() => openItem(item)}
                >
                  <span className={s.notifIcon} style={{ color, background }}>
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span>
                    <span className={s.notifTitle}>{item.title}</span>
                    <br />
                    <span className={s.notifTime}>{formatDate(item.date, i18n.language)}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className={s.popFoot}>
            <button type="button" className={s.textBtn} onClick={() => setUnreadOnly(false)}>
              {t('nav:seeAllNotif')}
            </button>
            <button
              type="button"
              className={s.textBtn}
              onClick={() => {
                onClose();
                navigate('/account/settings');
              }}
            >
              {t('nav:notifSettings')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
