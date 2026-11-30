import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar } from 'lucide-react';
import { cx } from '../lib/cx';
import { currentStreak } from '../lib/stats';
import { useStore } from '../lib/store';
import { daysBetween, formatDate, isoDate } from '../lib/time';
import Ring from './Ring';
import s from './ExamWidget.module.css';
import ui from './ui.module.css';

const SUGGESTIONS = ['NCLC 7', 'NCLC 9', 'B1', 'B2', 'C1'];
const MAX_TARGET = 24;

export default function ExamWidget() {
  const { t, i18n } = useTranslation('nav');
  const exam = useStore((state) => state.exam);
  const updateExam = useStore((state) => state.updateExam);
  const widget = useStore((state) => state.examWidget);
  const setWidget = useStore((state) => state.setExamWidget);
  const attempts = useStore((state) => state.attempts);
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState(exam.date);
  const [target, setTarget] = useState(exam.target);

  const today = isoDate();
  const days = exam.date ? daysBetween(today, exam.date) : null;
  const hasDate = days !== null && days >= 0;
  const urgent = hasDate && days <= 14;
  const color = urgent ? '#DC2626' : '#FF7A45';
  const track = urgent ? '#FDE2E2' : '#FFE7D9';
  const span = hasDate && exam.setAt ? daysBetween(exam.setAt, exam.date) : 0;
  const progress = span > 0 ? Math.max(0.03, daysBetween(exam.setAt, today) / span) : 0.03;

  const startEditing = () => {
    setDate(exam.date);
    setTarget(exam.target);
    setEditing(true);
  };

  const save = (nextDate: string) => {
    updateExam({ date: nextDate, target: target.trim() });
    setEditing(false);
  };

  if (widget === 'closed') {
    return (
      <div className={s.root}>
        <button
          type="button"
          className={s.bubble}
          aria-label={hasDate ? `${t('examIn')} ${days} ${t('days')}` : t('setDate')}
          onClick={() => setWidget('open')}
        >
          {hasDate ? (
            <Ring size={56} stroke={5} value={progress} color={color} track={track}>
              <span className={s.days}>{days}</span>
              <span className={s.daysLabel}>{t('daysShort')}</span>
            </Ring>
          ) : (
            <>
              <Calendar size={26} color="var(--color-primary)" aria-hidden="true" />
              <span className={s.plus} aria-hidden="true">
                +
              </span>
            </>
          )}
        </button>
      </div>
    );
  }

  const previewDays = date ? daysBetween(today, date) : null;
  const datePast = previewDays !== null && previewDays < 0;

  return (
    <div className={s.root}>
      <section className={s.panel} aria-label={t('myExam')}>
        <div className={s.head}>
          {t('myExam')}
          <button
            type="button"
            className={s.collapse}
            aria-label={t('collapse')}
            onClick={() => {
              setEditing(false);
              setWidget('closed');
            }}
          >
            –
          </button>
        </div>

        {editing || !hasDate ? (
          <>
            {!editing && exam.date && <p className={s.help}>{t('past')}</p>}
            {!editing && !exam.date && <p className={s.help}>{t('examHelp')}</p>}
            {!editing && (
              <button type="button" className={s.link} onClick={startEditing}>
                {t('setDate')}
              </button>
            )}
            {editing && (
              <>
                <label className={s.field}>
                  {t('examDate')}
                  <input
                    className={s.input}
                    type="date"
                    min={today}
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                  />
                </label>
                <label className={s.field}>
                  {t('targetLabel')}
                  <input
                    className={s.input}
                    type="text"
                    maxLength={MAX_TARGET}
                    placeholder={t('targetPh')}
                    value={target}
                    onChange={(event) => setTarget(event.target.value)}
                  />
                </label>
                <div className={s.suggest}>
                  {SUGGESTIONS.map((suggestion) => (
                    <button key={suggestion} type="button" className={s.suggestBtn} onClick={() => setTarget(suggestion)}>
                      {suggestion}
                    </button>
                  ))}
                </div>
                {previewDays !== null && previewDays >= 0 && (
                  <p className={s.preview}>
                    {t('examIn')} {previewDays} {t('days')}
                    {target.trim() && ` · ${t('target')} ${target.trim()}`}
                  </p>
                )}
                {datePast && (
                  <p className={s.error} role="alert">
                    {t('dateInPast')}
                  </p>
                )}
                <div className={s.actions}>
                  <button type="button" className={cx(ui.btn, ui.outline)} onClick={() => save('')}>
                    {t('noDate')}
                  </button>
                  <button
                    type="button"
                    className={cx(ui.btn, ui.solid)}
                    disabled={datePast}
                    onClick={() => save(date)}
                  >
                    {t('save')}
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <div className={s.summary}>
              <Ring size={76} stroke={6} value={progress} color={color} track={track}>
                <span className={s.days}>{days}</span>
                <span className={s.daysLabel}>{t('daysShort')}</span>
              </Ring>
              <div>
                <div className={s.date}>{days === 0 ? t('todayTxt') : formatDate(exam.date, i18n.language)}</div>
                {exam.target && (
                  <div className={s.line}>
                    {t('targetCap')} {exam.target}
                  </div>
                )}
                <div className={s.line}>🔥 {t('streakTxt', { n: currentStreak(attempts) })}</div>
              </div>
            </div>
            <button type="button" className={s.link} onClick={startEditing}>
              {t('editDate')}
            </button>
          </>
        )}
      </section>
    </div>
  );
}
