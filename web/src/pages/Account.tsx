import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ChartColumn, ChevronDown, CircleHelp, Crown, Settings as SettingsIcon, Target, User } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import { Avatar } from '../components/UserMenu';
import ui from '../components/ui.module.css';
import { api } from '../lib/api';
import { changePassword, deleteAccount, errorCode, useAuth } from '../lib/auth';
import { cx } from '../lib/cx';
import { useIndex } from '../lib/data';
import { LANGS } from '../lib/i18n';
import { SKILLS, skillVars } from '../lib/skills';
import { activityByDay, currentStreak, longestStreak, ofSkill } from '../lib/stats';
import { useStore, type Settings } from '../lib/store';
import { addDays, daysBetween, formatDate, isoDate } from '../lib/time';
import { isMcqAttempt } from '../lib/types';
import s from './account.module.css';

const TABS = [
  { id: 'profile', icon: User },
  { id: 'goal', icon: Target },
  { id: 'progress', icon: ChartColumn },
  { id: 'plan', icon: Crown },
  { id: 'settings', icon: SettingsIcon },
  { id: 'help', icon: CircleHelp },
];

const LANG_NAMES = { vi: 'Tiếng Việt', en: 'English', fr: 'Français' };
const EXAM_TYPES = ['TCF Canada', 'TCF Québec', 'TCF Tout public'];
const DAILY_MINS = [30, 60, 90, 120];
const PASSAGE_SIZES = [
  { key: 'small', size: 15 },
  { key: 'medium', size: 17 },
  { key: 'large', size: 20 },
];
const HEAT_COLORS = ['#EEF0F4', '#C9D3F5', '#7F96E6', '#2346D3'];
const AVATAR_SIZE = 160;

function useSavedFlag() {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!saved) return;
    const handle = window.setTimeout(() => setSaved(false), 2500);
    return () => window.clearTimeout(handle);
  }, [saved]);
  return [saved, () => setSaved(true)] as const;
}

function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <label className={s.field}>
      {label}
      {children}
    </label>
  );
}

async function resizePhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const side = Math.min(bitmap.width, bitmap.height);
  canvas
    .getContext('2d')
    ?.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      AVATAR_SIZE,
      AVATAR_SIZE,
    );
  return canvas.toDataURL('image/jpeg', 0.85);
}

function PasswordPanel() {
  const { t, i18n } = useTranslation('account');
  const user = useAuth((state) => state.user);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, flagSaved] = useSavedFlag();
  if (!user) return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (next !== confirm) {
      setError('password_mismatch');
      return;
    }
    setBusy(true);
    try {
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setOpen(false);
      flagSaved();
    } catch (failure) {
      setError(errorCode(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className={cx(s.row, s.rowBetween)}>
        <div>
          <div style={{ color: 'var(--color-ink)', fontWeight: 600 }}>{t('pwd')}</div>
          <div className={s.hint}>
            {user.passwordChangedAt
              ? t('pwdChanged', { d: formatDate(user.passwordChangedAt, i18n.language) })
              : t('pwdNone')}
          </div>
        </div>
        <div className={s.row} style={{ marginTop: 0 }}>
          {saved && (
            <span className={s.savedMsg} role="status">
              {t('saved')}
            </span>
          )}
          <button type="button" className={cx(ui.btn, ui.outline)} aria-expanded={open} onClick={() => setOpen(!open)}>
            {t('changePwd')}
          </button>
        </div>
      </div>
      {open && (
        <form onSubmit={submit}>
          <div className={s.formGrid}>
            {user.hasPassword && (
              <Field label={t('curPwd')}>
                <input
                  className={s.input}
                  type="password"
                  required
                  autoComplete="current-password"
                  value={current}
                  onChange={(event) => setCurrent(event.target.value)}
                />
              </Field>
            )}
            <Field label={t('newPwd')}>
              <input
                className={s.input}
                type="password"
                required
                autoComplete="new-password"
                value={next}
                onChange={(event) => setNext(event.target.value)}
              />
            </Field>
            <Field label={t('confirmPwd')}>
              <input
                className={s.input}
                type="password"
                required
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </Field>
          </div>
          <div className={s.row}>
            <button type="submit" className={cx(ui.btn, ui.solid)} disabled={busy}>
              {t('save')}
            </button>
            {error && (
              <span className={s.errorMsg} role="alert">
                {t(`common:err_${error}`, { defaultValue: t('common:err_server_error') })}
              </span>
            )}
          </div>
        </form>
      )}
    </>
  );
}

function ProfileTab() {
  const { t } = useTranslation('account');
  const user = useAuth((state) => state.user);
  const profile = useStore((state) => state.profile);
  const updateProfile = useStore((state) => state.updateProfile);
  const [form, setForm] = useState({ ...profile, name: profile.name || user?.name || '' });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [saved, flagSaved] = useSavedFlag();

  const input = (key: 'name' | 'phone' | 'country' | 'nativeLang') => ({
    className: s.input,
    value: form[key],
    onChange: (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value }),
  });

  return (
    <>
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>{t('tab_profile')}</h2>
        <div className={s.avatarRow}>
          <Avatar profile={profile} fallback={form.name || user?.email || t('nav:sampleName')} large />
          <label className={cx(ui.btn, ui.outline, s.fileLabel)}>
            {t('changePhoto')}
            <input
              type="file"
              accept="image/*"
              aria-label={t('avatar')}
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (file) updateProfile({ photo: await resizePhoto(file) });
              }}
            />
          </label>
          {profile.photo && (
            <button type="button" className={cx(ui.btn, ui.outline)} onClick={() => updateProfile({ photo: '' })}>
              {t('removePhoto')}
            </button>
          )}
        </div>
        <div className={s.formGrid}>
          <Field label={t('fullName')}>
            <input {...input('name')} autoComplete="name" />
          </Field>
          <Field
            label={
              <>
                {t('email')} {user?.emailVerified && <span className={s.verified}>✓ {t('verified')}</span>}
              </>
            }
          >
            <input className={s.input} value={user?.email ?? ''} readOnly />
          </Field>
          <Field label={t('phone')}>
            <input {...input('phone')} type="tel" autoComplete="tel" />
          </Field>
          <Field label={t('country')}>
            <input {...input('country')} />
          </Field>
          <Field label={t('nativeLang')}>
            <input {...input('nativeLang')} />
          </Field>
        </div>
        <div className={s.row}>
          <button
            type="button"
            className={cx(ui.btn, ui.solid)}
            onClick={() => {
              updateProfile({
                name: form.name,
                phone: form.phone,
                country: form.country,
                nativeLang: form.nativeLang,
              });
              flagSaved();
            }}
          >
            {t('save')}
          </button>
          {saved && (
            <span className={s.savedMsg} role="status">
              {t('saved')}
            </span>
          )}
        </div>
      </section>

      <section className={ui.card}>
        <h2 className={ui.cardTitle}>{t('security')}</h2>
        <PasswordPanel />
        <div className={cx(s.row, s.rowBetween)}>
          <span style={{ color: 'var(--color-ink)', fontWeight: 600 }}>{t('google')}</span>
          {user?.googleLinked ? (
            <span className={cx(ui.chip, ui.chipGood)}>{t('connected')}</span>
          ) : (
            <span className={s.hint}>{t('notLinked')}</span>
          )}
        </div>
      </section>

      <section className={cx(ui.card, s.dangerCard)}>
        <h2 className={cx(ui.cardTitle, s.dangerTitle)}>{t('danger')}</h2>
        <p className={s.hint} style={{ marginTop: 6 }}>
          {t('deleteHint')}
        </p>
        <div className={s.row}>
          <button type="button" className={cx(ui.btn, ui.danger)} onClick={() => setConfirmDelete(true)}>
            {t('deleteAcc')}
          </button>
          {deleteError && (
            <span className={s.errorMsg} role="alert">
              {t('common:err_server_error')}
            </span>
          )}
        </div>
      </section>

      {confirmDelete && (
        <ConfirmDialog
          title={t('deleteQ')}
          body={t('deleteHint')}
          cancelLabel={t('nav:cancel')}
          confirmLabel={t('deleteAcc')}
          danger
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            setDeleteError(false);
            deleteAccount().catch((failure) => {
              console.error(failure);
              setDeleteError(true);
            });
          }}
        />
      )}
    </>
  );
}

function GoalTab() {
  const { t } = useTranslation('account');
  const exam = useStore((state) => state.exam);
  const updateExam = useStore((state) => state.updateExam);
  const [form, setForm] = useState(exam);
  const [saved, flagSaved] = useSavedFlag();
  const today = isoDate();
  const days = form.date ? daysBetween(today, form.date) : null;
  const showDays = days !== null && days >= 0;

  return (
    <>
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>{t('tab_goal')}</h2>
        <div className={s.formGrid}>
          <Field label={t('examType')}>
            <select
              className={s.input}
              value={form.type}
              onChange={(event) => setForm({ ...form, type: event.target.value })}
            >
              {EXAM_TYPES.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </Field>
          <Field label={t('examDate')}>
            <input
              className={s.input}
              type="date"
              min={today}
              value={form.date}
              onChange={(event) => setForm({ ...form, date: event.target.value })}
            />
          </Field>
          <Field label={t('overallTarget')}>
            <input
              className={s.input}
              maxLength={24}
              placeholder={t('targetPh')}
              value={form.target}
              onChange={(event) => setForm({ ...form, target: event.target.value })}
            />
          </Field>
        </div>

        <h3 className={ui.cardTitle} style={{ marginTop: 18, fontSize: 15 }}>
          {t('perSkill')}
        </h3>
        <div className={s.formGrid}>
          {SKILLS.map((skill) => (
            <Field key={skill} label={skill}>
              <input
                className={s.input}
                maxLength={24}
                placeholder={t('targetPh')}
                value={form.skills[skill]}
                onChange={(event) =>
                  setForm({ ...form, skills: { ...form.skills, [skill]: event.target.value } })
                }
              />
            </Field>
          ))}
        </div>

        <h3 className={ui.cardTitle} style={{ marginTop: 18, fontSize: 15 }}>
          {t('dailyTime')}
        </h3>
        <div className={s.options}>
          {DAILY_MINS.map((mins) => (
            <button
              key={mins}
              type="button"
              className={s.option}
              aria-pressed={form.mins === mins}
              onClick={() => setForm({ ...form, mins })}
            >
              {mins} {t('minutes')}
            </button>
          ))}
        </div>

        <div className={s.row}>
          <button
            type="button"
            className={cx(ui.btn, ui.solid)}
            onClick={() => {
              updateExam(form);
              flagSaved();
            }}
          >
            {t('save')}
          </button>
          {showDays && (
            <span className={ui.chip}>
              {t('daysLeft', { n: days })}
              {form.target && ` · ${form.target}`}
            </span>
          )}
          {!form.date && <span className={s.hint}>{t('noDateYet')}</span>}
          {saved && (
            <span className={s.savedMsg} role="status">
              {t('saved')}
            </span>
          )}
        </div>
      </section>

      {showDays && (
        <section className={ui.card}>
          <h2 className={ui.cardTitle}>{t('plan')}</h2>
          <p style={{ marginTop: 8 }}>
            {t('planTxt', {
              d: days,
              m: form.mins,
              s: Math.max(2, Math.round(form.mins / 30) + 1),
              w: Math.max(1, Math.round(form.mins / 45)),
            })}
          </p>
        </section>
      )}
    </>
  );
}

function ProgressTab() {
  const { t, i18n } = useTranslation('account');
  const attempts = useStore((state) => state.attempts);
  const { data: index } = useIndex();
  const hours = attempts.reduce((sum, attempt) => sum + attempt.usedSec, 0) / 3600;
  const activity = activityByDay(attempts);

  const today = isoDate();
  const endOfWeek = addDays(today, 6 - ((new Date().getDay() + 6) % 7));
  const columns = Array.from({ length: 12 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => addDays(endOfWeek, -(11 - week) * 7 - (6 - day))),
  );

  const totals = {
    CE: index?.CE.length ?? 0,
    CO: index?.CO.length ?? 0,
    EE: index?.EE.reduce((sum, item) => sum + item.combinaisons, 0) ?? 0,
    EO: index?.EO.reduce((sum, item) => sum + item.combinaisons, 0) ?? 0,
  };

  const stats = [
    { label: t('statTests'), value: attempts.length },
    { label: t('statHours'), value: hours.toFixed(1) },
    { label: t('statStreak'), value: `${currentStreak(attempts)} ${t('days')}` },
    { label: t('statBest'), value: `${longestStreak(attempts)} ${t('days')}` },
  ];

  return (
    <>
      <div className={ui.statGrid} style={{ marginTop: 0 }}>
        {stats.map((stat) => (
          <div key={stat.label} className={ui.stat}>
            <div className={ui.statLabel}>{stat.label}</div>
            <div className={ui.statValue}>{stat.value}</div>
          </div>
        ))}
      </div>

      <section className={ui.card}>
        <h2 className={ui.cardTitle}>{t('bySkill')}</h2>
        {SKILLS.map((skill) => {
          const done = new Set(
            ofSkill(attempts, skill).map((attempt) =>
              isMcqAttempt(attempt) ? attempt.serie : `${attempt.session}.${attempt.combo}`,
            ),
          ).size;
          return (
            <div key={skill} className={s.barRow} style={skillVars(skill)}>
              <span>{t(`nav:${skill}`)}</span>
              <div className={ui.track}>
                <span className={ui.fill} style={{ width: totals[skill] ? `${(100 * done) / totals[skill]}%` : 0 }} />
              </div>
              <span className={s.barValue}>
                {done} / {totals[skill]}
              </span>
            </div>
          );
        })}
      </section>

      <section className={ui.card}>
        <h2 className={ui.cardTitle}>{t('activity')}</h2>
        <div className={s.heatmap}>
          {columns.map((week) => (
            <div key={week[0]} className={s.heatColumn}>
              {week.map((day) => {
                const count = activity.get(day) ?? 0;
                return (
                  <span
                    key={day}
                    className={s.heatCell}
                    style={{ background: HEAT_COLORS[Math.min(3, count)], opacity: day > today ? 0.35 : 1 }}
                    title={`${formatDate(day, i18n.language)}: ${count}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div className={s.heatLegend}>
          {t('less')}
          {HEAT_COLORS.map((color) => (
            <span key={color} className={s.heatSwatch} style={{ background: color }} />
          ))}
          {t('more')}
        </div>
        <div className={s.row}>
          <Link to="/history" className={s.link}>
            {t('seeHistory')} →
          </Link>
        </div>
      </section>
    </>
  );
}

function PlanTab() {
  const { t } = useTranslation('account');
  const plans = [
    { name: t('free'), price: null, features: ['f1', 'f2'], current: true },
    { name: t('month'), price: t('price'), features: ['f3', 'f2', 'f4', 'f5', 'f6'], featured: true },
    { name: t('half'), price: t('price'), features: ['f3', 'f2', 'f4', 'f5', 'f6', 'f7'] },
  ];
  return (
    <>
      <div className={s.plans}>
        {plans.map((plan) => (
          <section key={plan.name} className={cx(ui.card, s.plan, plan.featured && s.planFeatured)}>
            <div className={s.planName}>
              {plan.name}
              {plan.featured && <span className={ui.chip}>{t('popular')}</span>}
            </div>
            <div className={s.price}>
              {plan.price ?? '0'}
              {plan.price && <span className={s.hint}> {t('perMonth')}</span>}
            </div>
            <ul className={s.features}>
              {plan.features.map((feature) => (
                <li key={feature}>{t(feature)}</li>
              ))}
            </ul>
            {plan.current ? (
              <span className={cx(ui.chip, ui.chipGood)} style={{ alignSelf: 'flex-start' }}>
                {t('current')}
              </span>
            ) : (
              <button type="button" className={cx(ui.btn, ui.solid)} disabled>
                {t('choose')}
              </button>
            )}
          </section>
        ))}
      </div>
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>{t('billing')}</h2>
        <p className={ui.empty}>{t('noBilling')}</p>
      </section>
    </>
  );
}

function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className={s.switchRow}>
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={s.switch}
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}

function SettingsTab() {
  const { t, i18n } = useTranslation('account');
  const settings = useStore((state) => state.settings);
  const update = useStore((state) => state.updateSettings);
  const toggle = (key: keyof Settings, label: string) => (
    <SwitchRow label={label} checked={Boolean(settings[key])} onChange={(value) => update({ [key]: value })} />
  );

  return (
    <>
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>{t('sLang')}</h2>
        <div className={s.options} style={{ marginTop: 10 }}>
          {LANGS.map((lang) => (
            <button
              key={lang}
              type="button"
              className={s.option}
              aria-pressed={i18n.language === lang}
              onClick={() => i18n.changeLanguage(lang)}
            >
              {LANG_NAMES[lang]}
            </button>
          ))}
        </div>
      </section>

      <section className={ui.card}>
        <h2 className={ui.cardTitle}>{t('sNotif')}</h2>
        {toggle('grade', t('nGrade'))}
        {toggle('daily', t('nDaily'))}
        {settings.daily && (
          <div className={s.switchRow}>
            <label htmlFor="remind-at">{t('remindAt')}</label>
            <input
              id="remind-at"
              className={s.timeInput}
              type="time"
              value={settings.remindAt}
              onChange={(event) => update({ remindAt: event.target.value })}
            />
          </div>
        )}
        {toggle('count', t('nCount'))}
        {toggle('newt', t('nNew'))}
        {toggle('weekly', t('nWeekly'))}
      </section>

      <section className={ui.card}>
        <h2 className={ui.cardTitle}>{t('sExam')}</h2>
        {toggle('autoNext', t('autoNext'))}
        {toggle('timer', t('showTimer'))}
        <div style={{ marginTop: 10, color: 'var(--color-ink)' }}>{t('fontSize')}</div>
        <div className={s.options} style={{ marginTop: 8 }}>
          {PASSAGE_SIZES.map(({ key, size }) => (
            <button
              key={key}
              type="button"
              className={s.option}
              aria-pressed={settings.size === size}
              onClick={() => update({ size })}
            >
              {t(key)}
            </button>
          ))}
        </div>
        <p className={s.sample} lang="fr" style={{ fontSize: settings.size }}>
          Bonjour Anna, est-ce que tu pourrais t’occuper de Jérôme après l’école vendredi ?
        </p>
      </section>
    </>
  );
}

function HelpTab() {
  const { t } = useTranslation('account');
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [type, setType] = useState('fbBug');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await api('/feedback', { method: 'POST', body: { type, message } });
      setSent(true);
      setMessage('');
    } catch (failure) {
      console.error(failure);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className={ui.card}>
        <h2 className={ui.cardTitle}>{t('faq')}</h2>
        <div style={{ marginTop: 8 }}>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className={s.faqItem}>
              <button
                type="button"
                className={s.faqQ}
                aria-expanded={openFaq === n}
                onClick={() => setOpenFaq(openFaq === n ? null : n)}
              >
                {t(`q${n}`)}
                <ChevronDown size={18} aria-hidden="true" />
              </button>
              {openFaq === n && <p className={s.faqA}>{t(`a${n}`)}</p>}
            </div>
          ))}
        </div>
      </section>

      <section className={ui.card}>
        <h2 className={ui.cardTitle}>{t('feedback')}</h2>
        <div style={{ marginTop: 10, fontSize: 'var(--size-small)', color: 'var(--color-ink)', fontWeight: 600 }}>
          {t('fbType')}
        </div>
        <div className={s.options}>
          {['fbBug', 'fbWrong', 'fbIdea'].map((option) => (
            <button
              key={option}
              type="button"
              className={s.option}
              aria-pressed={type === option}
              onClick={() => setType(option)}
            >
              {t(option)}
            </button>
          ))}
        </div>
        <div style={{ marginTop: 12 }}>
          <Field label={t('fbMsg')}>
            <textarea
              className={cx(s.input, s.textarea)}
              placeholder={t('fbPh')}
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                setSent(false);
              }}
            />
          </Field>
        </div>
        <div className={s.row}>
          <button
            type="button"
            className={cx(ui.btn, ui.solid)}
            disabled={!message.trim() || busy}
            onClick={() => void send()}
          >
            {t('send')}
          </button>
          {failed && (
            <span className={s.errorMsg} role="alert">
              {t('common:err_server_error')}
            </span>
          )}
          {sent && (
            <span className={s.savedMsg} role="status">
              {t('sent')}
            </span>
          )}
        </div>
        <p className={s.hint} style={{ marginTop: 12 }}>
          {t('contact')}
        </p>
      </section>
    </>
  );
}

const PANELS: Record<string, () => JSX.Element> = {
  profile: ProfileTab,
  goal: GoalTab,
  progress: ProgressTab,
  plan: PlanTab,
  settings: SettingsTab,
  help: HelpTab,
};

export default function Account() {
  const { t } = useTranslation('account');
  const { tab } = useParams();
  const navigate = useNavigate();
  const accountTab = useStore((state) => state.accountTab);
  const setAccountTab = useStore((state) => state.setAccountTab);

  useEffect(() => {
    if (tab && PANELS[tab]) setAccountTab(tab);
  }, [setAccountTab, tab]);

  if (!tab || !PANELS[tab]) return <Navigate to={`/account/${PANELS[accountTab] ? accountTab : 'profile'}`} replace />;
  const Panel = PANELS[tab];

  return (
    <div className={ui.page}>
      <h1 className={ui.title}>{t('title')}</h1>
      <div className={s.layout}>
        <div className={cx(ui.card, s.menu)} role="tablist" aria-orientation="vertical">
          {TABS.map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={s.tab}
              onClick={() => navigate(`/account/${id}`)}
            >
              <Icon size={18} aria-hidden="true" />
              {t(`tab_${id}`)}
            </button>
          ))}
        </div>
        <div className={s.content} role="tabpanel">
          <Panel key={tab} />
        </div>
      </div>
    </div>
  );
}
