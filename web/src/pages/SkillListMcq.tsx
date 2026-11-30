import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import SkillHeading from '../components/SkillHeading';
import { StartButton } from '../components/StartExam';
import { Loading } from '../components/Status';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { useIndex } from '../lib/data';
import { nclcLabel } from '../lib/nclc';
import { DURATION_MIN, skillVars } from '../lib/skills';
import { mcqSummary, ofSkill } from '../lib/stats';
import { useStore } from '../lib/store';
import { pad2 } from '../lib/time';
import type { McqAttempt, McqSkill } from '../lib/types';
import s from './pages.module.css';

export default function SkillListMcq({ skill }: { skill: McqSkill }) {
  const { t } = useTranslation();
  const { data: index, failed } = useIndex();
  const attempts = ofSkill<McqAttempt>(useStore((state) => state.attempts), skill);
  if (!index) return <Loading failed={failed} />;

  const series = index[skill];
  const path = `/${skill.toLowerCase()}`;
  const summary = mcqSummary(attempts);
  const doneCount = new Set(attempts.map((attempt) => attempt.serie)).size;

  return (
    <div className={ui.page} style={skillVars(skill)}>
      <SkillHeading skill={skill} />

      <div className={ui.statGrid}>
        <div className={ui.stat}>
          <div className={ui.statLabel}>{t('completed')}</div>
          <div className={ui.statValue}>
            {doneCount}/{series.length}
          </div>
        </div>
        <div className={ui.stat}>
          <div className={ui.statLabel}>{t('best')}</div>
          <div className={ui.statValue}>{summary.best ?? '—'}</div>
        </div>
        <div className={ui.stat}>
          <div className={ui.statLabel}>{t('avg')}</div>
          <div className={ui.statValue}>{summary.average ?? '—'}</div>
        </div>
        <div className={ui.stat}>
          <div className={ui.statLabel}>{t('level_now')}</div>
          <div className={ui.statValue}>{summary.latest ? nclcLabel(summary.latest.nclc) : '—'}</div>
        </div>
      </div>

      <div className={s.testGrid}>
        {series.map(({ serie, questions }) => {
          const mine = attempts.filter((attempt) => attempt.serie === serie);
          const name = pad2(serie);
          const done = mine.length > 0;
          return (
            <article key={serie} className={cx(ui.card, ui.liftable)}>
              <div className={s.testName}>
                {t('serie')} {name}
                <span className={cx(s.dot, done && s.dotDone)} aria-hidden="true" />
              </div>
              <div className={s.testMeta}>
                {questions} {t('questions')} · {DURATION_MIN[skill]} {t('minutes')}
              </div>
              <div className={cx(s.testScore, done && s.testScoreDone)}>
                {done
                  ? `${t('best')}: ${Math.max(...mine.map((attempt) => attempt.score))} · ${mine.length} ${t('attempts')}`
                  : t('not_done')}
              </div>
              <div className={s.testBtns}>
                <StartButton
                  skill={skill}
                  draftId={name}
                  to={`${path}/${name}`}
                  name={`${t('serie')} ${name}`}
                  facts={[`${questions} ${t('questions')}`, `${DURATION_MIN[skill]} ${t('minutes')}`]}
                  className={cx(ui.btn, done ? ui.outline : ui.solid)}
                >
                  {done ? t('retake') : t('start')}
                </StartButton>
                {done && (
                  <Link className={cx(ui.btn, ui.solid)} to={`/result/${mine[mine.length - 1].id}`}>
                    {t('view_result')}
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
