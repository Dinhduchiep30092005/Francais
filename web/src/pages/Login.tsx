import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useSearchParams } from 'react-router-dom';
import { LangSwitch } from '../components/LangMenu';
import ui from '../components/ui.module.css';
import { errorCode, login, loginWithGoogle, register, useAuth } from '../lib/auth';
import { cx } from '../lib/cx';
import s from './login.module.css';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

const GOOGLE_SCRIPT = 'https://accounts.google.com/gsi/client';
const GOOGLE_BUTTON_WIDTH = 340;

let googleScript: Promise<void> | null = null;

function loadGoogleScript() {
  googleScript ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GOOGLE_SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      googleScript = null;
      reject(new Error('Google script failed to load'));
    };
    document.head.appendChild(script);
  });
  return googleScript;
}

// Only same-site paths: "//host" would be read by the browser as another site.
const safeNext = (next: string | null) => (next?.startsWith('/') && !next.startsWith('//') ? next : '/');

export default function Login() {
  const { t, i18n } = useTranslation();
  const status = useAuth((state) => state.status);
  const clientId = useAuth((state) => state.googleClientId);
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const googleButton = useRef<HTMLDivElement>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (failure) {
      setError(errorCode(failure));
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!clientId) return;
    let active = true;
    loadGoogleScript().then(
      () => {
        if (!active || !googleButton.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: ({ credential }) => void run(() => loginWithGoogle(credential)),
        });
        window.google.accounts.id.renderButton(googleButton.current, {
          theme: 'outline',
          size: 'large',
          width: GOOGLE_BUTTON_WIDTH,
          locale: i18n.language,
        });
      },
      (failure) => {
        console.error(failure);
        if (active) setError('google_failed');
      },
    );
    return () => {
      active = false;
    };
  }, [clientId, i18n.language]);

  if (status === 'authed') return <Navigate to={safeNext(params.get('next'))} replace />;

  const isRegister = mode === 'register';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isRegister && password !== confirm) {
      setError('password_mismatch');
      return;
    }
    void run(() => (isRegister ? register(email, password, name) : login(email, password)));
  };

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError('');
  };

  return (
    <main className={s.page}>
      <div className={s.lang}>
        <LangSwitch />
      </div>
      <div className={s.brand}>
        <img src="/logo.svg" alt="" width={44} height={44} />
        <span className={s.word}>Palier</span>
      </div>
      <p className={s.tagline}>{t('tagline')}</p>

      <div className={s.card}>
        <div className={s.tabs} role="tablist">
          <button type="button" role="tab" aria-selected={!isRegister} className={s.tab} onClick={() => switchMode('login')}>
            {t('login')}
          </button>
          <button type="button" role="tab" aria-selected={isRegister} className={s.tab} onClick={() => switchMode('register')}>
            {t('register')}
          </button>
        </div>

        <form onSubmit={submit}>
          {isRegister && (
            <label className={s.field}>
              {t('account:fullName')}
              <input
                className={s.input}
                value={name}
                maxLength={80}
                autoComplete="name"
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          )}
          <label className={s.field}>
            {t('account:email')}
            <input
              className={s.input}
              type="email"
              required
              value={email}
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label className={s.field}>
            {t('account:pwd')}
            <input
              className={s.input}
              type="password"
              required
              value={password}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {isRegister && (
            <>
              <p className={s.hint}>{t('password_rule')}</p>
              <label className={s.field}>
                {t('account:confirmPwd')}
                <input
                  className={s.input}
                  type="password"
                  required
                  value={confirm}
                  autoComplete="new-password"
                  onChange={(event) => setConfirm(event.target.value)}
                />
              </label>
            </>
          )}
          {error && (
            <p className={s.error} role="alert">
              {t(`err_${error}`, { defaultValue: t('err_server_error') })}
            </p>
          )}
          <button type="submit" className={cx(ui.btn, ui.solid, s.submit)} disabled={busy}>
            {isRegister ? t('register') : t('login')}
          </button>
        </form>

        <div className={s.divider}>{t('or')}</div>
        {clientId ? (
          <div ref={googleButton} className={s.google} />
        ) : (
          <>
            <button type="button" className={cx(ui.btn, ui.outline, s.googleOff)} disabled>
              {t('account:google')}
            </button>
            <p className={s.hint}>{t('google_off')}</p>
          </>
        )}
      </div>
    </main>
  );
}
