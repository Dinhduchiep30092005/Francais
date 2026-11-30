import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import locales from './locales.json';
import extra from './locales.extra.json';
import { loadText, saveText } from './storage';

export const LANGS = ['vi', 'en', 'fr'] as const;
export type Lang = (typeof LANGS)[number];

const STORAGE_KEY = 'palier.lang';

function initialLang(): Lang {
  const saved = loadText(STORAGE_KEY);
  return LANGS.find((lang) => lang === saved) ?? 'vi';
}

// Strings the spec needs but locales.json does not define live in locales.extra.json.
const merged = Object.fromEntries(
  LANGS.map((lang) => [
    lang,
    {
      common: { ...locales[lang].common, ...extra[lang].common },
      nav: locales[lang].nav,
      account: { ...locales[lang].account, ...extra[lang].account },
    },
  ]),
);

// locales.json writes variables as {n}; i18next expects {{n}}.
const resources = JSON.parse(JSON.stringify(merged).replace(/\{(\w+)\}/g, '{{$1}}'));

i18n.use(initReactI18next).init({
  resources,
  lng: initialLang(),
  fallbackLng: 'vi',
  ns: ['common', 'nav', 'account'],
  defaultNS: 'common',
  interpolation: { escapeValue: false },
});

i18n.on('languageChanged', (lang) => {
  saveText(STORAGE_KEY, lang);
  document.documentElement.lang = lang;
});
document.documentElement.lang = i18n.language;

export default i18n;
