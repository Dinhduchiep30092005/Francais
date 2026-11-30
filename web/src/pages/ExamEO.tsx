import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { Mic, Square } from 'lucide-react';
import { LeaveDialog, SubmitDialog } from '../components/ExamDialogs';
import ExamTopBar from '../components/ExamTopBar';
import Ring from '../components/Ring';
import { ExamGuard } from '../components/StartExam';
import { Loading } from '../components/Status';
import TakeList from '../components/TakeList';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { useJson } from '../lib/data';
import { useAuth } from '../lib/auth';
import { addTake, listTakes, reassignTakes, recordingOwner, type Take } from '../lib/recordings';
import { DURATION_MIN, sessionTitle, skillVars } from '../lib/skills';
import { clearDraft, loadDraft, saveDraft } from '../lib/storage';
import { useStore } from '../lib/store';
import { formatClock } from '../lib/time';
import type { Session, WriteAttempt } from '../lib/types';
import { useBack, useCountdown, useLeaveGuard } from '../lib/useExam';
import s from './exam.module.css';

interface Draft {
  startedAt: number;
  endAt: number;
  tab: number;
}

function Runner({ data, combo }: { data: Session; combo: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useStore((state) => state.settings);
  const addAttempt = useStore((state) => state.addAttempt);
  const id = `${data.session}.${combo}`;
  const userId = useAuth((state) => state.user?.id ?? '');
  const owner = recordingOwner(userId, `draft.${id}`);
  const total = DURATION_MIN.EO * 60;
  const tasks = data.combinaisons.find((c) => c.k === combo)?.tasks ?? [];

  const [draft, setDraft] = useState<Draft>(() => {
    const saved = loadDraft<Draft>('EO', id);
    if (saved) return saved;
    const now = Date.now();
    return { startedAt: now, endAt: now + total * 1000, tab: 1 };
  });
  const [takes, setTakes] = useState<Take[]>([]);
  const [recordingSince, setRecordingSince] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [micError, setMicError] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const recorder = useRef<(() => Promise<void>) | null>(null);
  const done = useRef(false);
  const latest = useRef(draft);
  latest.current = draft;
  const blocker = useLeaveGuard(done);
  const blockerRef = useRef(blocker);
  blockerRef.current = blocker;
  const back = useBack('/eo');

  const refresh = useCallback(() => listTakes(owner).then(setTakes), [owner]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!done.current) saveDraft('EO', id, draft);
  }, [id, draft]);

  const stopRecording = useCallback(async () => {
    const finish = recorder.current;
    if (!finish) return;
    recorder.current = null;
    setRecordingSince(null);
    setElapsed(0);
    await finish();
  }, []);

  useEffect(
    () => () => {
      recorder.current?.();
    },
    [],
  );

  const startRecording = async () => {
    setMicError(false);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      console.error(error);
      setMicError(true);
      return;
    }
    const media = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    const since = Date.now();
    const task = latest.current.tab;
    media.ondataavailable = (event) => chunks.push(event.data);
    const finished = new Promise<void>((resolve) => {
      media.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        await addTake({
          owner,
          task,
          blob: new Blob(chunks, { type: media.mimeType }),
          seconds: Math.round((Date.now() - since) / 1000),
        });
        await refresh();
        resolve();
      };
    });
    recorder.current = () => {
      if (media.state !== 'inactive') media.stop();
      return finished;
    };
    media.start();
    setRecordingSince(since);
  };

  const task = tasks.find((candidate) => candidate.t === draft.tab);
  const limit = task?.seconds ?? 0;

  useEffect(() => {
    if (recordingSince === null) return;
    const handle = window.setInterval(() => {
      const seconds = (Date.now() - recordingSince) / 1000;
      setElapsed(seconds);
      if (seconds >= limit) stopRecording();
    }, 200);
    return () => window.clearInterval(handle);
  }, [limit, recordingSince, stopRecording]);

  const submit = useCallback(async () => {
    if (done.current) return;
    done.current = true;
    if (blockerRef.current.state === 'blocked') blockerRef.current.reset();
    await stopRecording();
    const { startedAt, endAt } = latest.current;
    const now = Date.now();
    const saved = await listTakes(owner);
    const counts: Record<number, number> = {};
    saved.forEach((take) => {
      counts[take.task] = (counts[take.task] ?? 0) + 1;
    });
    const attempt: WriteAttempt = {
      id: String(now),
      skill: 'EO',
      session: data.session,
      combo,
      takes: counts,
      usedSec: Math.round((Math.min(now, endAt) - startedAt) / 1000),
      date: new Date(now).toISOString(),
    };
    await reassignTakes(owner, recordingOwner(userId, attempt.id));
    addAttempt(attempt);
    clearDraft('EO', id);
    navigate(`/result/${attempt.id}`, { replace: true });
  }, [addAttempt, combo, data.session, id, navigate, owner, stopRecording, userId]);

  const remaining = useCountdown(draft.endAt, submit);
  if (!task) return <Loading failed />;

  const recording = recordingSince !== null;
  const taskTakes = takes.filter((take) => take.task === task.t);
  const left = recording ? Math.max(0, limit - elapsed) : limit;

  return (
    <div style={skillVars('EO')}>
      <ExamTopBar
        kicker={t('sk_EO')}
        title={`${sessionTitle(data.session, data.month, t)} · ${t('combinaison')} ${combo}`}
        onBack={back}
        clock={{ remaining, total, visible: settings.timer }}
        onSubmit={() => setConfirming(true)}
      />
      <div className={s.tabs} role="tablist">
        {tasks.map((item) => {
          const count = takes.filter((take) => take.task === item.t).length;
          return (
            <button
              key={item.t}
              type="button"
              role="tab"
              aria-selected={item.t === draft.tab}
              disabled={recording}
              className={s.tab}
              onClick={() => setDraft((d) => ({ ...d, tab: item.t }))}
            >
              <div className={s.tabName}>
                {t('task')} {item.t} · {t(`kind${item.t}`)}
              </div>
              <div className={s.tabMeta}>{formatClock(item.seconds ?? 0)}</div>
              <div className={cx(s.tabStatus, count > 0 ? s.good : s.muted)} title={t('takes')}>
                <Mic size={12} aria-label={t('takes')} /> {count}
              </div>
            </button>
          );
        })}
      </div>
      <main className={s.twoCols}>
        <section className={cx(ui.card, s.col)}>
          <div className={s.label}>{t('subject')}</div>
          <p className={cx(s.prompt, s.promptLarge)} lang="fr">
            {task.prompt}
          </p>
          <div className={s.tipBox}>
            <div className={s.tipLabel}>{t('tip')}</div>
            <p>{t(`tip${task.t}`)}</p>
          </div>
        </section>
        <section className={s.col}>
          <div className={s.recorder}>
            <span className={s.recStatus} role="status">
              <span className={cx(s.recDot, recording && s.recDotOn)} />
              {recording ? t('recording') : t('ready')}
            </span>
            <Ring size={190} stroke={10} value={limit ? left / limit : 0} color="#B79CFF" track="rgba(255,255,255,.14)">
              <span className={s.ringTime}>{formatClock(left)}</span>
            </Ring>
            <button
              type="button"
              className={s.recBtn}
              onClick={recording ? stopRecording : startRecording}
            >
              {recording ? <Square size={16} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
              {recording ? t('stop') : t('record')}
            </button>
            {micError && (
              <p className={s.micError} role="alert">
                {t('mic_error')}
              </p>
            )}
            <div className={s.takes}>
              <div className={s.takesTitle}>{t('takes')}</div>
              <TakeList takes={taskTakes} />
            </div>
          </div>
        </section>
      </main>
      <LeaveDialog blocker={blocker} />
      {confirming && <SubmitDialog unanswered={null} onCancel={() => setConfirming(false)} onConfirm={submit} />}
    </div>
  );
}

export default function ExamEO() {
  const { session, combo } = useParams();
  const { data, failed } = useJson<Session>(`data/eo/${session}.json`);
  return (
    <ExamGuard skill="EO" draftId={`${session}.${combo}`}>
      {data ? <Runner key={`${session}.${combo}`} data={data} combo={Number(combo)} /> : <Loading failed={failed} />}
    </ExamGuard>
  );
}
