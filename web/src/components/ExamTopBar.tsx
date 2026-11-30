import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { cx } from '../lib/cx';
import { formatClock } from '../lib/time';
import { LangSwitch } from './LangMenu';
import ui from './ui.module.css';
import s from '../pages/exam.module.css';

const LOW_TIME_SEC = 5 * 60;

interface Props {
  kicker: string;
  title: string;
  onBack: () => void;
  clock?: { remaining: number; total: number; visible: boolean };
  onSubmit?: () => void;
}

export default function ExamTopBar({ kicker, title, onBack, clock, onSubmit }: Props) {
  const { t } = useTranslation();
  const low = clock !== undefined && clock.remaining < LOW_TIME_SEC;
  return (
    <>
      <header className={s.bar}>
        <button type="button" className={s.back} aria-label={t('back')} onClick={onBack}>
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className={s.heading}>
          <div className={s.headingKicker}>{kicker}</div>
          <div className={s.headingTitle}>{title}</div>
        </div>
        {clock && (clock.visible || low) && (
          <div className={s.clock} role="timer">
            <div className={s.clockLabel}>{t('time_left')}</div>
            <div className={cx(s.clockValue, low && s.clockLow)}>{formatClock(clock.remaining)}</div>
          </div>
        )}
        {onSubmit && (
          <button type="button" className={cx(ui.btn, ui.solid)} onClick={onSubmit}>
            {t('submit')}
          </button>
        )}
        <LangSwitch />
      </header>
      {clock && (
        <div className={s.timeTrack} aria-hidden="true">
          <span className={s.timeFill} style={{ width: `${(100 * (clock.total - clock.remaining)) / clock.total}%` }} />
        </div>
      )}
    </>
  );
}
