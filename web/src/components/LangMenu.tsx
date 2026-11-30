import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Globe } from 'lucide-react';
import { LANGS } from '../lib/i18n';
import { useDismiss } from './useDismiss';
import s from './Nav.module.css';

const LANG_NAMES = { vi: 'Tiếng Việt', en: 'English', fr: 'Français' };

interface Props {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export default function LangMenu({ open, onToggle, onClose }: Props) {
  const { t, i18n } = useTranslation();
  return (
    <div className={s.menuRoot}>
      <button
        type="button"
        className={s.iconBtn}
        aria-label={`${i18n.language.toUpperCase()} · ${t('nav:lang')}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={onToggle}
      >
        <Globe size={18} aria-hidden="true" />
        {i18n.language.toUpperCase()}
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className={`${s.pop} ${s.langPop}`} role="menu">
          {LANGS.map((lang) => (
            <button
              key={lang}
              type="button"
              role="menuitemradio"
              aria-checked={i18n.language === lang}
              className={s.langItem}
              onClick={() => {
                i18n.changeLanguage(lang);
                onClose();
              }}
            >
              <span className={s.langCode}>{lang.toUpperCase()}</span>
              {LANG_NAMES[lang]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Self-contained language menu for screens without the main navigation. */
export function LangSwitch() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(root, open, close);
  return (
    <div ref={root}>
      <LangMenu open={open} onToggle={() => setOpen((value) => !value)} onClose={close} />
    </div>
  );
}
