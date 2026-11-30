import { useTranslation } from 'react-i18next';
import type { Skill } from '../lib/types';
import s from '../pages/pages.module.css';

export default function SkillHeading({ skill }: { skill: Skill }) {
  const { t, i18n } = useTranslation();
  // The kicker is always the French exam name, so a French title needs a different word.
  const title = i18n.resolvedLanguage === 'fr' ? t(`nav:${skill}`) : t(`sk_${skill}`);
  return (
    <header>
      <p className={s.skillKicker} lang="fr">
        {t(`sk_${skill}`, { lng: 'fr' })} · {skill}
      </p>
      <h1 className={s.skillTitle}>{title}</h1>
    </header>
  );
}
