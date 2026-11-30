import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pause, Play } from 'lucide-react';
import type { Take } from '../lib/recordings';
import { formatClock } from '../lib/time';
import s from '../pages/exam.module.css';

export default function TakeList({ takes }: { takes: Take[] }) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState<number | null>(null);
  const player = useRef<{ audio: HTMLAudioElement; url: string } | null>(null);

  const stop = () => {
    if (!player.current) return;
    player.current.audio.pause();
    URL.revokeObjectURL(player.current.url);
    player.current = null;
    setCurrent(null);
  };

  useEffect(() => stop, []);

  const toggle = (take: Take) => {
    const wasPlaying = current === take.id;
    stop();
    if (wasPlaying) return;
    const url = URL.createObjectURL(take.blob);
    const audio = new Audio(url);
    audio.onended = stop;
    player.current = { audio, url };
    setCurrent(take.id);
    audio.play().catch((error) => {
      console.error(error);
      stop();
    });
  };

  if (takes.length === 0) return <p className={s.noTakes}>{t('no_takes')}</p>;

  return (
    <>
      {takes.map((take, index) => (
        <div key={take.id} className={s.take}>
          <button
            type="button"
            className={s.takePlay}
            aria-label={`${t('listen_again')} · ${t('take')} ${index + 1}`}
            onClick={() => toggle(take)}
          >
            {current === take.id ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          </button>
          <span>
            {t('take')} {index + 1} · {formatClock(take.seconds)}
          </span>
        </div>
      ))}
    </>
  );
}
