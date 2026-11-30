import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { LeaveDialog, SubmitDialog } from '../components/ExamDialogs';
import ExamTopBar from '../components/ExamTopBar';
import { ExamGuard } from '../components/StartExam';
import { Loading } from '../components/Status';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { useJson } from '../lib/data';
import { DURATION_MIN, sessionTitle, skillVars } from '../lib/skills';
import { clearDraft, loadDraft, saveDraft } from '../lib/storage';
import { useStore } from '../lib/store';
import type { Session, Task, WriteAttempt } from '../lib/types';
import { useBack, useCountdown, useLeaveGuard } from '../lib/useExam';
import s from './exam.module.css';

export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

export function wordStatus(words: number, task: Task) {
  if (words < (task.min ?? 0)) return 'under';
  if (words > (task.max ?? Infinity)) return 'over';
  return 'ok';
}

interface Draft {
  startedAt: number;
  endAt: number;
  texts: Record<number, string>;
  tab: number;
}

function Runner({ data, combo }: { data: Session; combo: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useStore((state) => state.settings);
  const addAttempt = useStore((state) => state.addAttempt);
  const id = `${data.session}.${combo}`;
  const total = DURATION_MIN.EE * 60;
  const tasks = data.combinaisons.find((c) => c.k === combo)?.tasks ?? [];

  const [draft, setDraft] = useState<Draft>(() => {
    const saved = loadDraft<Draft>('EE', id);
    if (saved) return saved;
    const now = Date.now();
    return { startedAt: now, endAt: now + total * 1000, texts: {}, tab: 1 };
  });
  const [confirming, setConfirming] = useState(false);

  const done = useRef(false);
  const latest = useRef(draft);
  latest.current = draft;
  const blocker = useLeaveGuard(done);
  const blockerRef = useRef(blocker);
  blockerRef.current = blocker;
  const back = useBack('/ee');

  useEffect(() => {
    if (!done.current) saveDraft('EE', id, draft);
  }, [id, draft]);

  const submit = useCallback(() => {
    if (done.current) return;
    done.current = true;
    if (blockerRef.current.state === 'blocked') blockerRef.current.reset();
    const { texts, startedAt, endAt } = latest.current;
    const now = Date.now();
    const attempt: WriteAttempt = {
      id: String(now),
      skill: 'EE',
      session: data.session,
      combo,
      texts,
      usedSec: Math.round((Math.min(now, endAt) - startedAt) / 1000),
      date: new Date(now).toISOString(),
    };
    addAttempt(attempt);
    clearDraft('EE', id);
    navigate(`/result/${attempt.id}`, { replace: true });
  }, [addAttempt, combo, data.session, id, navigate]);

  const remaining = useCountdown(draft.endAt, submit);
  const task = tasks.find((candidate) => candidate.t === draft.tab);
  if (!task) return <Loading failed />;

  const text = draft.texts[task.t] ?? '';
  const words = countWords(text);
  const status = wordStatus(words, task);
  const scale = (task.max ?? 1) * 1.25;

  return (
    <div style={skillVars('EE')}>
      <ExamTopBar
        kicker={t('sk_EE')}
        title={`${sessionTitle(data.session, data.month, t)} · ${t('combinaison')} ${combo}`}
        onBack={back}
        clock={{ remaining, total, visible: settings.timer }}
        onSubmit={() => setConfirming(true)}
      />
      <div className={s.tabs} role="tablist">
        {tasks.map((item) => {
          const count = countWords(draft.texts[item.t] ?? '');
          const itemStatus = wordStatus(count, item);
          return (
            <button
              key={item.t}
              type="button"
              role="tab"
              aria-selected={item.t === draft.tab}
              className={s.tab}
              onClick={() => setDraft((d) => ({ ...d, tab: item.t }))}
            >
              <div className={s.tabName}>
                {t('task')} {item.t}
              </div>
              <div className={s.tabMeta}>
                {item.min}–{item.max} {t('words')} · {item.suggested} {t('minutes')}
              </div>
              <div
                className={cx(
                  s.tabStatus,
                  count === 0 ? s.muted : itemStatus === 'ok' ? s.good : itemStatus === 'over' ? s.bad : s.warn,
                )}
              >
                {count === 0 ? t('not_written') : `${count} ${t('words')}${itemStatus === 'ok' ? ` · ${t('ok')}` : ''}`}
              </div>
            </button>
          );
        })}
      </div>
      <main className={s.twoCols}>
        <section className={cx(ui.card, s.col)}>
          <div className={s.label}>{t('subject')}</div>
          <div lang="fr">
            {task.title && <h2 className={s.promptTitle}>{task.title}</h2>}
            {task.prompt && <p className={s.prompt}>{task.prompt}</p>}
            {task.documents.map((document) => (
              <div key={document.label} className={s.doc}>
                <div className={s.docLabel}>{document.label}</div>
                <p className={s.docText}>{document.text}</p>
              </div>
            ))}
          </div>
        </section>
        <section className={cx(ui.card, s.col)}>
          <div className={s.writeHead}>
            <label className={s.label} htmlFor="ee-text">
              {t('your_text')}
            </label>
            <span className={s.saved}>{t('draft_saved')}</span>
          </div>
          <textarea
            id="ee-text"
            className={s.textarea}
            lang="fr"
            spellCheck={false}
            value={text}
            onChange={(event) => {
              const value = event.target.value;
              setDraft((d) => ({ ...d, texts: { ...d.texts, [task.t]: value } }));
            }}
          />
          <div className={s.wordRow}>
            <span className={s.wordCount}>
              <strong>{words}</strong> {t('words')}
            </span>
            <span className={cx(s.wordStatus, status === 'ok' ? s.good : status === 'over' ? s.bad : s.warn)}>
              {status === 'ok'
                ? t('in_range')
                : status === 'under'
                  ? `${t('missing')}: ${(task.min ?? 0) - words} ${t('words')}`
                  : `${t('over')}: ${words - (task.max ?? 0)} ${t('words')}`}
            </span>
          </div>
          <div className={s.wordBar} aria-hidden="true">
            <span
              className={s.wordZone}
              style={{
                left: `${(100 * (task.min ?? 0)) / scale}%`,
                width: `${(100 * ((task.max ?? 0) - (task.min ?? 0))) / scale}%`,
              }}
            />
            <span className={s.wordFill} style={{ width: `${Math.min(100, (100 * words) / scale)}%` }} />
          </div>
        </section>
      </main>
      <LeaveDialog blocker={blocker} />
      {confirming && <SubmitDialog unanswered={null} onCancel={() => setConfirming(false)} onConfirm={submit} />}
    </div>
  );
}

export default function ExamEE() {
  const { session, combo } = useParams();
  const { data, failed } = useJson<Session>(`data/ee/${session}.json`);
  return (
    <ExamGuard skill="EE" draftId={`${session}.${combo}`}>
      {data ? <Runner key={`${session}.${combo}`} data={data} combo={Number(combo)} /> : <Loading failed={failed} />}
    </ExamGuard>
  );
}
