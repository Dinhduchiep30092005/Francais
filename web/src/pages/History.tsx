import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { nclcLabel } from '../lib/nclc';
import { MAX_SCORE } from '../lib/scoring';
import { SKILLS, attemptTitle, skillVars } from '../lib/skills';
import { newestFirst } from '../lib/stats';
import { useStore } from '../lib/store';
import { formatClock, formatDate } from '../lib/time';
import { isMcqAttempt, type Skill } from '../lib/types';
import s from './pages.module.css';

export default function History() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const attempts = useStore((state) => state.attempts);
  const [filter, setFilter] = useState<Skill | 'all'>('all');
  const rows = newestFirst(attempts).filter((attempt) => filter === 'all' || attempt.skill === filter);

  return (
    <div className={ui.page}>
      <h1 className={ui.title}>{t('hist_title')}</h1>

      <div className={s.filters}>
        {(['all', ...SKILLS] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={s.filter}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {value === 'all' ? t('all') : value}
          </button>
        ))}
      </div>

      <div className={cx(ui.card, s.tableCard)}>
        {rows.length === 0 ? (
          <p className={ui.empty}>{t('empty_history')}</p>
        ) : (
          <table className={s.table}>
            <thead>
              <tr>
                <th scope="col">{t('date')}</th>
                <th scope="col">{t('skill')}</th>
                <th scope="col">{t('test')}</th>
                <th scope="col">{t('score')}</th>
                <th scope="col">{t('level')}</th>
                <th scope="col">{t('duration')}</th>
                <th scope="col">
                  <span className={ui.srOnly}>{t('open')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((attempt) => (
                <tr
                  key={attempt.id}
                  className={s.clickRow}
                  style={skillVars(attempt.skill)}
                  onClick={() => navigate(`/result/${attempt.id}`)}
                >
                  <td>{formatDate(attempt.date, i18n.language)}</td>
                  <td>
                    <span className={s.skillCell}>
                      <span className={ui.code}>{attempt.skill}</span>
                      {t(`sk_${attempt.skill}`)}
                    </span>
                  </td>
                  <td>{attemptTitle(attempt, t)}</td>
                  <td>
                    {isMcqAttempt(attempt) ? (
                      `${attempt.score} / ${MAX_SCORE}`
                    ) : (
                      <span className={s.awaiting}>{t('awaiting')}</span>
                    )}
                  </td>
                  <td>{isMcqAttempt(attempt) ? nclcLabel(attempt.nclc) : '—'}</td>
                  <td>{formatClock(attempt.usedSec)}</td>
                  <td>
                    <Link
                      to={`/result/${attempt.id}`}
                      className={s.openLink}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {t('open')} →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
