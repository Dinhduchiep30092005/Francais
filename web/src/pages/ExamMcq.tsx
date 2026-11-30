import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import AudioPlayer from '../components/AudioPlayer';
import { LeaveDialog, SubmitDialog } from '../components/ExamDialogs';
import ExamTopBar from '../components/ExamTopBar';
import { ExamGuard } from '../components/StartExam';
import { Loading } from '../components/Status';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { useJson } from '../lib/data';
import { nclcFor } from '../lib/nclc';
import { gradeAttempt, levelOf } from '../lib/scoring';
import { DURATION_MIN, skillVars } from '../lib/skills';
import { clearDraft, loadDraft, saveDraft } from '../lib/storage';
import { useStore } from '../lib/store';
import { pad2 } from '../lib/time';
import type { McqAttempt, McqSkill, Serie } from '../lib/types';
import { useBack, useCountdown, useLeaveGuard } from '../lib/useExam';
import s from './exam.module.css';

const LETTERS = ['A', 'B', 'C', 'D'];

interface Draft {
  startedAt: number;
  endAt: number;
  answers: Record<number, string>;
  flagged: number[];
  current: number;
}

function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && target.matches('input, textarea, select, [contenteditable]');
}

function Runner({ skill, data }: { skill: McqSkill; data: Serie }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useStore((state) => state.settings);
  const addAttempt = useStore((state) => state.addAttempt);
  const id = pad2(data.serie);
  const total = DURATION_MIN[skill] * 60;
  const count = data.questions.length;

  const [draft, setDraft] = useState<Draft>(() => {
    const saved = loadDraft<Draft>(skill, id);
    if (saved) return saved;
    const now = Date.now();
    return { startedAt: now, endAt: now + total * 1000, answers: {}, flagged: [], current: 1 };
  });
  const [confirming, setConfirming] = useState(false);

  const done = useRef(false);
  const latest = useRef(draft);
  latest.current = draft;
  const blocker = useLeaveGuard(done);
  const blockerRef = useRef(blocker);
  blockerRef.current = blocker;
  const back = useBack(`/${skill.toLowerCase()}`);

  useEffect(() => {
    if (!done.current) saveDraft(skill, id, draft);
  }, [skill, id, draft]);

  const submit = useCallback(() => {
    if (done.current) return;
    done.current = true;
    if (blockerRef.current.state === 'blocked') blockerRef.current.reset();
    const { answers, startedAt, endAt } = latest.current;
    const grade = gradeAttempt(data.questions, answers);
    const now = Date.now();
    const attempt: McqAttempt = {
      id: String(now),
      skill,
      serie: data.serie,
      answers,
      score: grade.score,
      nclc: nclcFor(skill, grade.score),
      correct: grade.correct,
      wrong: grade.wrong,
      levels: grade.levels,
      usedSec: Math.round((Math.min(now, endAt) - startedAt) / 1000),
      date: new Date(now).toISOString(),
    };
    addAttempt(attempt);
    clearDraft(skill, id);
    navigate(`/result/${attempt.id}`, { replace: true });
  }, [addAttempt, data, id, navigate, skill]);

  const remaining = useCountdown(draft.endAt, submit);

  const goTo = useCallback(
    (n: number) => setDraft((d) => ({ ...d, current: Math.min(count, Math.max(1, n)) })),
    [count],
  );

  const choose = useCallback(
    (letter: string) =>
      setDraft((d) => ({
        ...d,
        answers: { ...d.answers, [d.current]: letter },
        current: settings.autoNext ? Math.min(count, d.current + 1) : d.current,
      })),
    [count, settings.autoNext],
  );

  const toggleFlag = useCallback(
    () =>
      setDraft((d) => ({
        ...d,
        flagged: d.flagged.includes(d.current) ? d.flagged.filter((n) => n !== d.current) : [...d.flagged, d.current],
      })),
    [],
  );

  const dialogOpen = confirming || blocker.state === 'blocked';
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (dialogOpen || isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toUpperCase();
      if (event.key === 'ArrowLeft') goTo(latest.current.current - 1);
      else if (event.key === 'ArrowRight') goTo(latest.current.current + 1);
      else if (key === 'F') toggleFlag();
      else if (LETTERS.includes(key)) choose(key);
      else if (['1', '2', '3', '4'].includes(key)) choose(LETTERS[Number(key) - 1]);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choose, dialogOpen, goTo, toggleFlag]);

  const question = data.questions[draft.current - 1];
  const level = levelOf(question.n);
  const answered = Object.keys(draft.answers).length;
  const unanswered = count - answered;
  const flagged = draft.flagged.includes(question.n);
  const unansweredText = `${unanswered} ${t('left_unanswered')}`;

  return (
    <div style={skillVars(skill)}>
      <ExamTopBar
        kicker={t(`sk_${skill}`)}
        title={`${t('serie')} ${id}`}
        onBack={back}
        clock={{ remaining, total, visible: settings.timer }}
        onSubmit={() => setConfirming(true)}
      />
      <main className={s.layout}>
        <div className={s.main}>
          <div className={s.qHead}>
            <span>
              {t('question')} {question.n} / {count}
            </span>
            <span className={ui.chip}>
              {level.level} · {level.points} {t('points')}
            </span>
          </div>

          {skill === 'CE' ? (
            <article className={cx(ui.card, s.passage)} lang="fr" style={{ fontSize: settings.size }}>
              {question.document?.map(([line, centered], index) => (
                <p key={index} style={centered ? { textAlign: 'center' } : undefined}>
                  {line}
                </p>
              ))}
            </article>
          ) : (
            <AudioPlayer key={question.n} src={`/${question.audio}`} />
          )}

          <section className={cx(ui.card, s.questionCard)}>
            {question.image && <img className={s.coImage} src={`/${question.image}`} alt={`${t('image')} ${question.n}`} />}
            {skill === 'CE' ? (
              <h2 className={s.questionText} lang="fr">
                {question.question}
              </h2>
            ) : (
              <p className={s.audioPrompt}>{t('audio_q')}</p>
            )}
            <div className={s.options} role="radiogroup" aria-label={`${t('question')} ${question.n}`} lang="fr">
              {question.options.map((option, index) => (
                <button
                  key={LETTERS[index]}
                  type="button"
                  role="radio"
                  aria-checked={draft.answers[question.n] === LETTERS[index]}
                  className={s.option}
                  onClick={() => choose(LETTERS[index])}
                >
                  <span className={s.letter}>{LETTERS[index]}</span>
                  <span>{option}</span>
                </button>
              ))}
            </div>
          </section>
        </div>

        <aside className={s.side}>
          <nav className={ui.card} style={{ padding: 14 }} aria-label={t('qgrid')}>
            <div className={s.gridHead}>
              {t('qgrid')}
              <span className={s.gridCount}>
                {answered}/{count} {t('answered')}
              </span>
            </div>
            <div className={s.grid}>
              {data.questions.map(({ n }) => {
                const isAnswered = draft.answers[n] !== undefined;
                const isFlagged = draft.flagged.includes(n);
                const isCurrent = n === draft.current;
                return (
                  <button
                    key={n}
                    type="button"
                    className={cx(
                      s.cell,
                      isAnswered && s.cellAnswered,
                      isCurrent && s.cellCurrent,
                      isFlagged && s.cellFlagged,
                    )}
                    aria-current={isCurrent ? 'true' : undefined}
                    aria-label={[
                      `${t('question')} ${n}`,
                      isAnswered ? t('answered') : t('unanswered'),
                      isFlagged ? t('flagged') : '',
                    ]
                      .filter(Boolean)
                      .join(', ')}
                    onClick={() => goTo(n)}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
            <div className={s.legend} aria-hidden="true">
              <span className={s.legendItem}>
                <span className={s.swatch} style={{ background: 'var(--color-ink)' }} />
                {t('current')}
              </span>
              <span className={s.legendItem}>
                <span className={s.swatch} style={{ background: 'var(--sk-tint)' }} />
                {t('answered')}
              </span>
              <span className={s.legendItem}>
                <span className={s.swatch} style={{ border: '2px solid var(--color-accent)' }} />
                {t('flagged')}
              </span>
              <span className={s.legendItem}>
                <span className={s.swatch} />
                {t('unanswered')}
              </span>
            </div>
          </nav>

          <div className={s.navBtns}>
            <button
              type="button"
              className={cx(ui.btn, ui.outline)}
              disabled={draft.current === 1}
              onClick={() => goTo(draft.current - 1)}
            >
              {t('prev')}
            </button>
            <button
              type="button"
              className={cx(ui.btn, ui.outline)}
              disabled={draft.current === count}
              onClick={() => goTo(draft.current + 1)}
            >
              {t('next')}
            </button>
            <button
              type="button"
              className={cx(ui.btn, ui.outline, s.flagBtn, flagged && s.flagOn)}
              aria-pressed={flagged}
              onClick={toggleFlag}
            >
              {flagged ? t('unflag') : t('flag')}
            </button>
          </div>

          <div className={cx(ui.card, s.submitCard)}>
            <span className={unanswered > 0 ? s.remaining : s.allDone}>
              {unanswered > 0 ? unansweredText : t('all_answered')}
            </span>
            <button type="button" className={cx(ui.btn, ui.solid)} onClick={() => setConfirming(true)}>
              {t('submit')}
            </button>
          </div>
        </aside>
      </main>

      <LeaveDialog blocker={blocker} />
      {confirming && (
        <SubmitDialog
          unanswered={unanswered > 0 ? unansweredText : t('all_answered')}
          onCancel={() => setConfirming(false)}
          onConfirm={submit}
        />
      )}
    </div>
  );
}

export default function ExamMcq({ skill }: { skill: McqSkill }) {
  const { serie } = useParams();
  const { data, failed } = useJson<Serie>(`data/${skill.toLowerCase()}/serie-${serie}.json`);
  return (
    <ExamGuard skill={skill} draftId={serie ?? ''}>
      {data ? <Runner key={`${skill}.${serie}`} skill={skill} data={data} /> : <Loading failed={failed} />}
    </ExamGuard>
  );
}
