import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import TrendChart from '../components/TrendChart';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { useIndex } from '../lib/data';
import { nclcLabel, parseTargetNclc, thresholdFor } from '../lib/nclc';
import { LEVELS, MAX_SCORE } from '../lib/scoring';
import { SKILLS, attemptTitle, skillVars } from '../lib/skills';
import { levelAccuracy, newestFirst, ofSkill } from '../lib/stats';
import { useStore } from '../lib/store';
import { formatClock, formatDate } from '../lib/time';
import { isMcqAttempt, type McqAttempt, type Skill } from '../lib/types';
import s from './pages.module.css';

function SkillCard({ skill, total }: { skill: Skill; total: number | null }) {
  const { t } = useTranslation();
  const attempts = useStore((state) => state.attempts);
  const mine = ofSkill(attempts, skill);
  const latest = mine[mine.length - 1];
  const mcq = skill === 'CE' || skill === 'CO';
  const done = new Set(
    mine.map((attempt) => (isMcqAttempt(attempt) ? attempt.serie : `${attempt.session}.${attempt.combo}`)),
  ).size;

  return (
    <Link to={`/${skill.toLowerCase()}`} className={cx(ui.card, ui.liftable, s.skillCard)} style={skillVars(skill)}>
      <div className={s.skillHead}>
        <span className={ui.code}>{skill}</span>
        {t(`sk_${skill}`)}
      </div>
      <div className={s.latestLabel}>{mcq ? t('latest') : t('submitted')}</div>
      <div className={s.latestRow}>
        {mcq ? (
          latest && isMcqAttempt(latest) ? (
            <>
              <span className={s.latestValue}>{latest.score}</span>
              <span className={s.latestMax}>/ {MAX_SCORE}</span>
              <span className={ui.chip}>{nclcLabel(latest.nclc)}</span>
            </>
          ) : (
            <span className={s.latestValue}>—</span>
          )
        ) : (
          <>
            <span className={s.latestValue}>{mine.length}</span>
            {mine.length > 0 && <span className={cx(ui.chip, ui.chipWarn)}>{t('awaiting')}</span>}
          </>
        )}
      </div>
      <div className={s.progressLabel}>
        {done} / {total ?? '…'} {mcq ? t('series_n') : t('combos_n')}
      </div>
      <div className={ui.track}>
        <span className={ui.fill} style={{ width: total ? `${(100 * done) / total}%` : 0 }} />
      </div>
    </Link>
  );
}

function barColor(percent: number) {
  if (percent >= 80) return 'var(--color-success)';
  if (percent >= 60) return '#5FB98A';
  return 'var(--color-accent)';
}

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const { data: index } = useIndex();
  const attempts = useStore((state) => state.attempts);
  const exam = useStore((state) => state.exam);

  const totals: Record<Skill, number | null> = {
    CE: index?.CE.length ?? null,
    CO: index?.CO.length ?? null,
    EE: index ? index.EE.reduce((sum, item) => sum + item.combinaisons, 0) : null,
    EO: index ? index.EO.reduce((sum, item) => sum + item.combinaisons, 0) : null,
  };

  const ce = ofSkill<McqAttempt>(attempts, 'CE').map((attempt) => attempt.score);
  const co = ofSkill<McqAttempt>(attempts, 'CO').map((attempt) => attempt.score);
  const targetNclc = parseTargetNclc(exam.skills.CE || exam.target);
  const targetValue = targetNclc === null ? null : thresholdFor('CE', targetNclc);
  const target =
    targetNclc !== null && targetValue !== null
      ? { label: `CE ${nclcLabel(targetNclc)} · ${targetValue}`, value: targetValue }
      : null;

  const accuracy = levelAccuracy(attempts);
  const recent = newestFirst(attempts).slice(0, 4);

  return (
    <div className={ui.page}>
      <h1 className={ui.title}>{t('dash_title')}</h1>

      <div className={s.skillGrid}>
        {SKILLS.map((skill) => (
          <SkillCard key={skill} skill={skill} total={totals[skill]} />
        ))}
      </div>

      <div className={s.twoCols}>
        <section className={cx(ui.card, s.grow)}>
          <h2 className={ui.cardTitle}>{t('trend')}</h2>
          {ce.length + co.length > 0 ? (
            <TrendChart ce={ce} co={co} target={target} />
          ) : (
            <p className={ui.empty}>{t('empty_trend')}</p>
          )}
        </section>
        <section className={cx(ui.card, s.shrink)}>
          <h2 className={ui.cardTitle}>{t('by_level')}</h2>
          {accuracy.size === 0 && <p className={ui.empty}>{t('empty_level')}</p>}
          {accuracy.size > 0 &&
            LEVELS.map(({ level }) => {
              const [correct, total] = accuracy.get(level) ?? [0, 1];
              const percent = Math.round((100 * correct) / total);
              return (
                <div key={level} className={s.levelRow}>
                  <strong>{level}</strong>
                  <span className={s.levelBar}>
                    <span className={s.levelFill} style={{ width: `${percent}%`, background: barColor(percent) }} />
                  </span>
                  <span className={s.levelPct}>{percent}%</span>
                </div>
              );
            })}
        </section>
      </div>

      <section className={ui.card} style={{ marginTop: 16 }}>
        <div className={s.cardHead}>
          <h2 className={ui.cardTitle}>{t('recent')}</h2>
          <Link to="/history" className={s.seeAll}>
            {t('see_all')}
          </Link>
        </div>
        {recent.length === 0 && <p className={ui.empty}>{t('empty_recent')}</p>}
        <div style={{ marginTop: 6 }}>
          {recent.map((attempt) => (
            <Link key={attempt.id} to={`/result/${attempt.id}`} className={s.recent} style={skillVars(attempt.skill)}>
              <span className={ui.code}>{attempt.skill}</span>
              <span className={s.recentName}>
                {attemptTitle(attempt, t)}
                <br />
                <span className={s.recentDate}>{formatDate(attempt.date, i18n.language)}</span>
              </span>
              <span className={s.recentFacts}>
                <span className={s.recentCell}>{formatClock(attempt.usedSec)}</span>
                {isMcqAttempt(attempt) ? (
                  <>
                    <span className={s.recentCell}>
                      {attempt.score} / {MAX_SCORE}
                    </span>
                    <span className={ui.chip}>{nclcLabel(attempt.nclc)}</span>
                  </>
                ) : (
                  <span className={cx(ui.chip, ui.chipWarn)}>{t('awaiting')}</span>
                )}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
