import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import SkillHeading from '../components/SkillHeading';
import { StartButton } from '../components/StartExam';
import { Loading } from '../components/Status';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { useIndex } from '../lib/data';
import { DURATION_MIN, sessionTitle, skillVars } from '../lib/skills';
import { ofSkill } from '../lib/stats';
import { useStore } from '../lib/store';
import type { WriteAttempt, WriteSkill } from '../lib/types';
import s from './pages.module.css';

export default function SkillListWrite({ skill }: { skill: WriteSkill }) {
  const { t } = useTranslation();
  const { data: index, failed } = useIndex();
  const attempts = ofSkill<WriteAttempt>(useStore((state) => state.attempts), skill);
  if (!index) return <Loading failed={failed} />;

  const sessions = index[skill];
  const path = `/${skill.toLowerCase()}`;
  const total = sessions.reduce((sum, item) => sum + item.combinaisons, 0);
  const doneCount = new Set(attempts.map((attempt) => `${attempt.session}.${attempt.combo}`)).size;

  return (
    <div className={ui.page} style={skillVars(skill)}>
      <SkillHeading skill={skill} />

      <div className={ui.statGrid}>
        <div className={ui.stat}>
          <div className={ui.statLabel}>{t('completed')}</div>
          <div className={ui.statValue}>
            {doneCount}/{total}
          </div>
        </div>
        <div className={ui.stat}>
          <div className={ui.statLabel}>{t('awaiting')}</div>
          <div className={ui.statValue}>{attempts.length}</div>
        </div>
        <div className={ui.stat}>
          <div className={ui.statLabel}>{t('per_combo')}</div>
          <div className={ui.statValue}>3</div>
        </div>
        <div className={ui.stat}>
          <div className={ui.statLabel}>{t('duration')}</div>
          <div className={ui.statValue}>
            {DURATION_MIN[skill]} {t('minutes')}
          </div>
        </div>
      </div>

      <div className={s.sessions}>
        {sessions.map(({ session, month, combinaisons }) => (
          <section key={session} className={ui.card}>
            <h2 className={ui.cardTitle}>{sessionTitle(session, month, t)}</h2>
            <p className={s.sessionMeta}>
              {combinaisons} {t('combos_n')} · 3 {t('tasks')}
            </p>
            <div className={s.combos}>
              {Array.from({ length: combinaisons }, (_, index) => index + 1).map((combo) => {
                const mine = attempts.filter((attempt) => attempt.session === session && attempt.combo === combo);
                const latest = mine[mine.length - 1];
                const name = (
                  <div className={s.comboName}>
                    {t('combinaison')} {combo}
                  </div>
                );
                if (latest) {
                  return (
                    <Link key={combo} to={`/result/${latest.id}`} className={cx(s.combo, ui.liftable)}>
                      {name}
                      <div className={cx(s.comboStatus, s.comboWaiting)}>{t('awaiting')}</div>
                    </Link>
                  );
                }
                return (
                  <StartButton
                    key={combo}
                    skill={skill}
                    draftId={`${session}.${combo}`}
                    to={`${path}/${session}/${combo}`}
                    name={`${sessionTitle(session, month, t)} · ${t('combinaison')} ${combo}`}
                    facts={[`3 ${t('tasks')}`, `${DURATION_MIN[skill]} ${t('minutes')}`]}
                    className={cx(s.combo, ui.liftable)}
                  >
                    {name}
                    <div className={s.comboStatus}>{t('start')}</div>
                  </StartButton>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
