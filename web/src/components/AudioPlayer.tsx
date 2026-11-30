import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { cx } from '../lib/cx';
import { formatClock } from '../lib/time';
import s from '../pages/exam.module.css';

// Deterministic, speech-like envelope: slow swells plus fast jitter.
const BARS = Array.from({ length: 140 }, (_, index) => {
  const swell = Math.abs(Math.sin(index * 0.11) * 0.55 + Math.sin(index * 0.043 + 1) * 0.35);
  const jitter = Math.abs(Math.sin(index * 1.93) * Math.cos(index * 0.71));
  return Math.round(14 + 86 * Math.min(1, swell * 0.7 + jitter * 0.45));
});
const KEY_STEP_SEC = 5;

export default function AudioPlayer({ src }: { src: string }) {
  const { t } = useTranslation();
  const audio = useRef<HTMLAudioElement>(null);
  const dragging = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = audio.current;
    return () => element?.pause();
  }, []);

  const play = () => {
    setFailed(false);
    audio.current?.play().catch((error) => {
      console.error(error);
      setFailed(true);
    });
  };

  const seek = (ratio: number) => {
    const element = audio.current;
    if (!element || !element.duration) return;
    element.currentTime = ratio * element.duration;
    setProgress(ratio);
  };

  const ratioAt = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    return Math.min(1, Math.max(0, (event.clientX - left) / width));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!duration) return;
    const now = progress * duration;
    let target: number;
    if (event.key === 'ArrowLeft') target = now - KEY_STEP_SEC;
    else if (event.key === 'ArrowRight') target = now + KEY_STEP_SEC;
    else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = duration;
    else return;
    // The exam page uses the same arrows to change question.
    event.stopPropagation();
    event.preventDefault();
    seek(Math.min(1, Math.max(0, target / duration)));
  };

  const finished = !playing && progress >= 1;
  const buttonLabel = playing ? t('pause') : finished ? t('replay') : t('play');
  const ButtonIcon = playing ? Pause : finished ? RotateCcw : Play;

  return (
    <div className={s.player}>
      <audio
        ref={audio}
        src={src}
        preload="auto"
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => {
          const element = event.currentTarget;
          if (element.duration && !dragging.current) setProgress(element.currentTime / element.duration);
        }}
        onEnded={() => setProgress(1)}
      />
      <button
        type="button"
        className={s.playBtn}
        aria-label={buttonLabel}
        onClick={() => (playing ? audio.current?.pause() : play())}
      >
        <ButtonIcon size={28} aria-hidden="true" />
      </button>
      <div className={s.playerBody}>
        <div
          className={s.wave}
          role="slider"
          tabIndex={0}
          aria-label={t('audio_seek')}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(progress * duration)}
          aria-valuetext={`${formatClock(progress * duration)} / ${formatClock(duration)}`}
          // A mouse seek must not take focus, so the arrows keep changing question afterwards.
          onMouseDown={(event) => event.preventDefault()}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            dragging.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            setProgress(ratioAt(event));
          }}
          onPointerMove={(event) => {
            if (dragging.current) setProgress(ratioAt(event));
          }}
          onPointerUp={(event) => {
            if (!dragging.current) return;
            dragging.current = false;
            seek(ratioAt(event));
            play();
          }}
          onPointerCancel={() => {
            dragging.current = false;
          }}
          onKeyDown={onKeyDown}
        >
          {BARS.map((height, index) => (
            <span
              key={index}
              className={cx(s.waveBar, index / BARS.length < progress ? s.waveDone : null)}
              style={{ height: `${height}%` }}
            />
          ))}
        </div>
        {failed && (
          <p className={s.audioError} role="alert">
            {t('audio_error')}
          </p>
        )}
      </div>
    </div>
  );
}
