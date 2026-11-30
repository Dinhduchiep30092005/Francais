import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { useBlocker, useLocation, useNavigate } from 'react-router-dom';

export function useCountdown(endAt: number, onExpire: () => void): number {
  const [now, setNow] = useState(() => Date.now());
  const expire = useRef(onExpire);
  expire.current = onExpire;

  useEffect(() => {
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= endAt) expire.current();
    };
    tick();
    const handle = window.setInterval(tick, 500);
    return () => window.clearInterval(handle);
  }, [endAt]);

  return Math.max(0, Math.ceil((endAt - now) / 1000));
}

/** Back to the previous screen, or to the fallback when the app was opened directly on this one. */
export function useBack(fallback: string) {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (location.key === 'default') navigate(fallback);
    else navigate(-1);
  };
}

/** Asks before leaving a running test; a submitted test (done = true) leaves freely. */
export function useLeaveGuard(done: MutableRefObject<boolean>) {
  return useBlocker(
    ({ currentLocation, nextLocation }) => !done.current && currentLocation.pathname !== nextLocation.pathname,
  );
}
