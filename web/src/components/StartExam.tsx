import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { SKILL_ICON, skillVars } from '../lib/skills';
import { loadDraft } from '../lib/storage';
import type { Skill } from '../lib/types';
import ConfirmDialog from './ConfirmDialog';
import s from './StartExam.module.css';

interface StartProps {
  skill: Skill;
  draftId: string;
  to: string;
  name: string;
  facts: string[];
  className?: string;
  children: ReactNode;
}

/** Opens a test after confirmation; an unfinished attempt resumes directly because its timer already runs. */
export function StartButton({ skill, draftId, to, name, facts, className, children }: StartProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const resuming = loadDraft(skill, draftId) !== null;
  const Icon = SKILL_ICON[skill];

  return (
    <>
      <button type="button" className={className} onClick={() => (resuming ? navigate(to) : setConfirming(true))}>
        {resuming ? t('resume') : children}
      </button>
      {confirming && (
        <ConfirmDialog
          title={t('start_q')}
          body={
            <div style={skillVars(skill)}>
              <div className={s.summary}>
                <span className={s.icon}>
                  <Icon size={24} aria-hidden="true" />
                </span>
                <div className={s.info}>
                  <div className={s.skill}>{t(`sk_${skill}`)}</div>
                  <div className={s.name}>{name}</div>
                  <div className={s.facts}>{facts.join(' · ')}</div>
                </div>
              </div>
              <ul className={s.rules}>
                <li className={s.rule}>
                  <Clock size={16} aria-hidden="true" />
                  {t('start_body')}
                </li>
              </ul>
            </div>
          }
          cancelLabel={t('nav:cancel')}
          confirmLabel={t('start_ok')}
          stretchActions
          onCancel={() => setConfirming(false)}
          onConfirm={() => navigate(to, { state: { confirmed: true } })}
        />
      )}
    </>
  );
}

/** A test can only open after the start confirmation, or to continue an unfinished attempt. */
export function ExamGuard({ skill, draftId, children }: { skill: Skill; draftId: string; children: ReactNode }) {
  const { state } = useLocation();
  const [allowed] = useState(() => Boolean(state?.confirmed) || loadDraft(skill, draftId) !== null);
  if (!allowed) return <Navigate to={`/${skill.toLowerCase()}`} replace />;
  return <>{children}</>;
}
