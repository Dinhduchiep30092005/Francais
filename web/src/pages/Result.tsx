import { Fragment, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Clock, Pause, Play } from 'lucide-react';
import ExamTopBar from '../components/ExamTopBar';
import ExamWidget from '../components/ExamWidget';
import Ring from '../components/Ring';
import { StartButton } from '../components/StartExam';
import { Loading } from '../components/Status';
import TakeList from '../components/TakeList';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { useJson } from '../lib/data';
import { nclcLabel, nextLevel } from '../lib/nclc';
import { useAuth } from '../lib/auth';
import { listTakes, recordingOwner, type Take } from '../lib/recordings';
import { LEVELS, MAX_SCORE, levelOf } from '../lib/scoring';
import { DURATION_MIN, attemptTitle, draftIdOf, examPath, skillVars } from '../lib/skills';
import { useStore } from '../lib/store';
import { formatClock, pad2 } from '../lib/time';
import { isMcqAttempt, type McqAttempt, type McqQuestion, type Serie, type Session, type WriteAttempt } from '../lib/types';
import { useBack } from '../lib/useExam';
import { countWords, wordStatus } from './ExamEE';
import s from './result.module.css';

const LETTERS = ['A', 'B', 'C', 'D'];
const SCALE = [4, 5, 6, 7, 8, 9, 10];

function NclcScale({ nclc }: { nclc: number }) {
  return (
    <div className={s.scale} aria-hidden="true">
      {SCALE.map((level) => (
        <div key={level} className={s.scaleCell}>
          <span className={cx(s.scaleBar, level === nclc && s.scaleNow, level < nclc && s.scalePassed)} />
          <span className={cx(s.scaleLabel, level === nclc && s.scaleLabelNow)}>{level === 10 ? '10+' : level}</span>
        </div>
      ))}
    </div>
  );
}

function ListenAgain({ src }: { src: string }) {
  const { t } = useTranslation();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  return (
    <>
      <audio ref={audio} src={src} preload="none" onEnded={() => setPlaying(false)} onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)} />
      <button
        type="button"
        className={cx(ui.btn, ui.outline)}
        onClick={() => (playing ? audio.current?.pause() : audio.current?.play().catch(console.error))}
      >
        {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        {t('listen_again')}
      </button>
    </>
  );
}

function ReviewOptions({ question, chosen }: { question: McqQuestion; chosen?: string }) {
  const { t, i18n } = useTranslation();
  return (
    <div lang="fr">
      {question.options.map((option, index) => {
        const letter = LETTERS[index];
        const isKey = letter === question.answer;
        const isWrongPick = letter === chosen && !isKey;
        return (
          <div key={letter} className={cx(s.reviewOption, isKey && s.reviewGood, isWrongPick && s.reviewBad)}>
            <strong>{letter}.</strong> {option}
            {isKey && (
              <span className={s.reviewTag} style={{ color: 'var(--color-success)' }} lang={i18n.language}>
                ✓ {t('key')}
              </span>
            )}
            {isWrongPick && (
              <span className={s.reviewTag} style={{ color: 'var(--color-danger)' }} lang={i18n.language}>
                ✗ {t('your_answer')}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ReviewDetail({ question, chosen, skill }: { question: McqQuestion; chosen?: string; skill: McqAttempt['skill'] }) {
  const { t } = useTranslation();
  if (skill === 'CE') {
    return (
      <div className={s.detail}>
        <div className={cx(s.detailCol, s.detailPassage)} lang="fr">
          {question.document?.map(([line, centered], index) => (
            <p key={index} style={centered ? { textAlign: 'center' } : undefined}>
              {line}
            </p>
          ))}
        </div>
        <div className={s.detailCol}>
          <p className={s.detailQuestion} lang="fr">
            {question.question}
          </p>
          <ReviewOptions question={question} chosen={chosen} />
          <div className={s.explain}>
            <div className={s.explainLabel}>{t('explanation')}</div>
            {question.explanation ? <p lang="fr">{question.explanation}</p> : <p>{t('no_explain')}</p>}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className={s.detail}>
      <div className={s.detailCol}>
        <ListenAgain src={`/${question.audio}`} />
        {question.image && <img className={s.image} src={`/${question.image}`} alt={`${t('image')} ${question.n}`} />}
        <ReviewOptions question={question} chosen={chosen} />
      </div>
      <div className={s.detailCol}>
        {question.transcript && (
          <div className={s.explain} style={{ marginTop: 0 }}>
            <div className={s.explainLabel}>{t('transcript')}</div>
            <p className={s.transcript} lang="fr">
              {question.transcript}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function McqResult({ attempt }: { attempt: McqAttempt }) {
  const { t } = useTranslation();
  const back = useBack(`/${attempt.skill.toLowerCase()}`);
  const { data, failed } = useJson<Serie>(`data/${attempt.skill.toLowerCase()}/serie-${pad2(attempt.serie)}.json`);
  const [wrongOnly, setWrongOnly] = useState(true);
  const [open, setOpen] = useState<number | null>(null);

  if (!data) return <Loading failed={failed} />;

  const count = data.questions.length;
  const next = nextLevel(attempt.skill, attempt.score);
  const title = attemptTitle(attempt, t);
  const rows = wrongOnly ? data.questions.filter((q) => attempt.wrong.includes(q.n)) : data.questions;

  return (
    <div style={skillVars(attempt.skill)}>
      <ExamTopBar kicker={t(`sk_${attempt.skill}`)} title={title} onBack={back} />
      <main className={s.page}>
        <section className={ui.card}>
          <div className={s.topRow}>
            <span className={s.kicker}>
              {t('result_kicker')} · {title}
            </span>
            <span className={ui.chip}>
              <Clock size={13} aria-hidden="true" /> {t('time_used')} {formatClock(attempt.usedSec)}
            </span>
          </div>
          <div className={s.scoreRow}>
            <Ring size={168} stroke={14} value={attempt.score / MAX_SCORE} color="var(--sk)" track="var(--sk-tint)">
              <span className={s.scoreValue}>{attempt.score}</span>
              <span className={s.scoreMax}>/ {MAX_SCORE}</span>
            </Ring>
            <div className={s.facts}>
              <div className={s.factRow}>
                <div>
                  <div className={s.factLabel}>{t('level')}</div>
                  <div className={s.nclc}>{nclcLabel(attempt.nclc)}</div>
                </div>
                <div>
                  <div className={s.factLabel}>{t('correct_of')}</div>
                  <div className={s.correct}>
                    {attempt.correct} / {count} · {Math.round((100 * attempt.correct) / count)}%
                  </div>
                </div>
              </div>
              <NclcScale nclc={attempt.nclc} />
              {next && <p className={s.nextLevel}>{t('next_level', { n: next.points, l: next.label })}</p>}
            </div>
          </div>
          <div className={s.actions}>
            <StartButton
              skill={attempt.skill}
              draftId={draftIdOf(attempt)}
              to={examPath(attempt)}
              name={title}
              facts={[`${count} ${t('questions')}`, `${DURATION_MIN[attempt.skill]} ${t('minutes')}`]}
              className={cx(ui.btn, ui.solid)}
            >
              {t('retake')}
            </StartButton>
            <Link className={cx(ui.btn, ui.outline)} to="/">
              {t('back_overview')}
            </Link>
          </div>
        </section>

        <section className={cx(ui.card, s.section)}>
          <h2 className={ui.cardTitle}>{t('by_level_one')}</h2>
          {LEVELS.map(({ level, from, to, points }) => {
            const cells = Array.from({ length: to - from + 1 }, (_, index) => from + index);
            const earned = cells.filter((n) => !attempt.wrong.includes(n)).length * points;
            return (
              <div key={level} className={s.levelRow}>
                <span className={s.levelName}>
                  <strong>{level}</strong> · {t('question')} {from}–{to} · {points} {t('points')}
                </span>
                <span className={s.levelCells} aria-hidden="true">
                  {cells.map((n) => (
                    <span key={n} className={cx(s.levelCell, !attempt.wrong.includes(n) && s.levelCellOk)} />
                  ))}
                </span>
                <span className={s.levelPts}>
                  {earned} / {cells.length * points}
                </span>
              </div>
            );
          })}
        </section>

        <section className={cx(ui.card, s.section)}>
          <div className={s.filters}>
            <h2 className={ui.cardTitle}>{t('review')}</h2>
            <div className={s.filterBtns}>
              <button type="button" className={s.filter} aria-pressed={wrongOnly} onClick={() => setWrongOnly(true)}>
                {t('wrong_only')} ({attempt.wrong.length})
              </button>
              <button type="button" className={s.filter} aria-pressed={!wrongOnly} onClick={() => setWrongOnly(false)}>
                {t('all')} ({count})
              </button>
            </div>
          </div>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th scope="col">{t('question')}</th>
                  <th scope="col">{t('level')}</th>
                  <th scope="col">{t('score')}</th>
                  <th scope="col">{t('your_answer')}</th>
                  <th scope="col">{t('key')}</th>
                  <th scope="col">
                    <span className={ui.srOnly}>{t('show')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((question) => {
                  const chosen = attempt.answers[question.n];
                  const ok = chosen === question.answer;
                  const { level, points } = levelOf(question.n);
                  const isOpen = open === question.n;
                  return (
                    <Fragment key={question.n}>
                      <tr className={s.row}>
                        <td>{question.n}</td>
                        <td>{level}</td>
                        <td className={ok ? s.pointsOk : s.pointsNo}>{ok ? `+${points}` : `0 / ${points}`}</td>
                        <td>
                          {chosen ?? t('no_answer')} {ok ? '✓' : '✗'}
                        </td>
                        <td>{question.answer}</td>
                        <td>
                          <button
                            type="button"
                            className={s.showBtn}
                            aria-expanded={isOpen}
                            onClick={() => setOpen(isOpen ? null : question.n)}
                          >
                            {isOpen ? t('hide') : t('show')}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={6}>
                            <ReviewDetail question={question} chosen={chosen} skill={attempt.skill} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      <ExamWidget />
    </div>
  );
}

function WriteResult({ attempt }: { attempt: WriteAttempt }) {
  const { t } = useTranslation();
  const skill = attempt.skill;
  const back = useBack(`/${skill.toLowerCase()}`);
  const { data, failed } = useJson<Session>(`data/${skill.toLowerCase()}/${attempt.session}.json`);
  const [takes, setTakes] = useState<Take[]>([]);
  const userId = useAuth((state) => state.user?.id ?? '');

  useEffect(() => {
    if (skill === 'EO') listTakes(recordingOwner(userId, attempt.id)).then(setTakes);
  }, [attempt.id, skill, userId]);

  if (!data) return <Loading failed={failed} />;

  const tasks = data.combinaisons.find((c) => c.k === attempt.combo)?.tasks ?? [];
  const title = attemptTitle(attempt, t);

  return (
    <div style={skillVars(skill)}>
      <ExamTopBar kicker={t(`sk_${skill}`)} title={title} onBack={back} />
      <main className={s.page}>
        <section className={ui.card}>
          <div className={s.topRow}>
            <span className={s.kicker}>
              {t('result_kicker')} · {title}
            </span>
            <span className={ui.chip}>
              <Clock size={13} aria-hidden="true" /> {t('time_used')} {formatClock(attempt.usedSec)}
            </span>
          </div>
          <h1 className={s.writeTitle}>{t('submitted_title')}</h1>
          <p className={s.writeNote}>{skill === 'EE' ? t('ai_note_ee') : t('ai_note_eo')}</p>
          <div className={s.actions}>
            <StartButton
              skill={skill}
              draftId={draftIdOf(attempt)}
              to={examPath(attempt)}
              name={title}
              facts={[`3 ${t('tasks')}`, `${DURATION_MIN[skill]} ${t('minutes')}`]}
              className={cx(ui.btn, ui.solid)}
            >
              {t('retake')}
            </StartButton>
            <Link className={cx(ui.btn, ui.outline)} to="/">
              {t('back_overview')}
            </Link>
          </div>
        </section>
        {tasks.map((task) => {
          const text = attempt.texts?.[task.t] ?? '';
          const words = countWords(text);
          const status = wordStatus(words, task);
          const taskTakes = takes.filter((take) => take.task === task.t);
          return (
            <section key={task.t} className={cx(ui.card, s.section)}>
              <div className={s.taskHead}>
                <h2 className={ui.cardTitle}>
                  {t('task')} {task.t}
                  {skill === 'EO' && ` · ${t(`kind${task.t}`)}`}
                </h2>
                <span className={s.pending}>{t('pending')} – / 20</span>
              </div>
              {skill === 'EE' ? (
                <>
                  <p
                    className={s.meta}
                    style={{
                      color: status === 'ok' ? 'var(--color-success)' : status === 'over' ? 'var(--color-danger)' : 'var(--color-warning-text)',
                    }}
                  >
                    {words} {t('words')}
                    {status === 'ok' && ` · ${t('ok')}`}
                  </p>
                  {text ? (
                    <p className={s.essay} lang="fr">
                      {text}
                    </p>
                  ) : (
                    <p className={s.writeNote}>{t('not_written')}</p>
                  )}
                </>
              ) : (
                <>
                  <p className={s.meta}>
                    {t('takes')}: {attempt.takes?.[task.t] ?? 0}
                  </p>
                  {taskTakes.length > 0 && (
                    <div className={s.resultTakes}>
                      <TakeList takes={taskTakes} />
                    </div>
                  )}
                </>
              )}
            </section>
          );
        })}
      </main>
      <ExamWidget />
    </div>
  );
}

export default function Result() {
  const { t } = useTranslation();
  const { attemptId } = useParams();
  const attempt = useStore((state) => state.attempts.find((item) => item.id === attemptId));
  if (!attempt) return <Loading failed message={t('not_found')} />;
  return isMcqAttempt(attempt) ? <McqResult attempt={attempt} /> : <WriteResult attempt={attempt} />;
}
