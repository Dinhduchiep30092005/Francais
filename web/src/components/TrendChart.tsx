import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_SCORE } from '../lib/scoring';
import ui from './ui.module.css';

interface Props {
  ce: number[];
  co: number[];
  target: { label: string; value: number } | null;
}

const HEIGHT = 240;
const MARGIN = { top: 14, right: 44, bottom: 28, left: 40 };
const TICKS = [0, 200, 400, 600];
const SERIES = [
  { key: 'CE', color: 'var(--color-skill-ce-main)' },
  { key: 'CO', color: 'var(--color-skill-co-main)' },
] as const;

function Marker({ series, x, y }: { series: 'CE' | 'CO'; x: number; y: number }) {
  const color = series === 'CE' ? SERIES[0].color : SERIES[1].color;
  if (series === 'CE') return <circle cx={x} cy={y} r={4.5} fill={color} stroke="#fff" strokeWidth={2} />;
  return <rect x={x - 4.5} y={y - 4.5} width={9} height={9} rx={2} fill={color} stroke="#fff" strokeWidth={2} />;
}

export default function TrendChart({ ce, co, target }: Props) {
  const { t } = useTranslation();
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (!root.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  const count = Math.max(ce.length, co.length);
  const innerWidth = Math.max(10, width - MARGIN.left - MARGIN.right);
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const x = (index: number) => MARGIN.left + (count <= 1 ? innerWidth / 2 : (index * innerWidth) / (count - 1));
  const y = (value: number) => MARGIN.top + innerHeight * (1 - value / MAX_SCORE);
  const labelStep = Math.max(1, Math.ceil(count / 8));
  const data = { CE: ce, CO: co };

  const endLabel = { CE: ce.length ? y(ce[ce.length - 1]) : 0, CO: co.length ? y(co[co.length - 1]) : 0 };
  if (ce.length && co.length && ce.length === co.length && Math.abs(endLabel.CE - endLabel.CO) < 14) {
    const middle = (endLabel.CE + endLabel.CO) / 2;
    const ceAbove = endLabel.CE <= endLabel.CO;
    endLabel.CE = middle + (ceAbove ? -7 : 7);
    endLabel.CO = middle + (ceAbove ? 7 : -7);
  }

  const onMove = (clientX: number) => {
    const left = root.current?.getBoundingClientRect().left ?? 0;
    const index = count <= 1 ? 0 : Math.round(((clientX - left - MARGIN.left) / innerWidth) * (count - 1));
    setHover(Math.min(count - 1, Math.max(0, index)));
  };

  return (
    <div ref={root} style={{ position: 'relative', marginTop: 12 }}>
      <div style={{ display: 'flex', gap: 16, color: 'var(--color-text)', fontSize: 12 }} aria-hidden="true">
        {SERIES.map(({ key }) => (
          <span key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <svg width={14} height={14}>
              <Marker series={key} x={7} y={7} />
            </svg>
            {key}
          </span>
        ))}
      </div>
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={t('trend')}
        style={{ display: 'block', maxWidth: '100%' }}
        onMouseMove={(event) => onMove(event.clientX)}
        onMouseLeave={() => setHover(null)}
      >
        {TICKS.map((tick) => (
          <g key={tick}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke="#EEF0F4" />
            <text x={MARGIN.left - 8} y={y(tick) + 4} textAnchor="end" fontSize={11} fill="var(--color-muted)">
              {tick}
            </text>
          </g>
        ))}
        {target && (
          <g>
            <line
              x1={MARGIN.left}
              x2={width - MARGIN.right}
              y1={y(target.value)}
              y2={y(target.value)}
              stroke="var(--color-muted)"
              strokeDasharray="5 4"
            />
            <text x={MARGIN.left + 4} y={y(target.value) - 6} fontSize={11} fill="var(--color-muted)">
              {target.label}
            </text>
          </g>
        )}
        {Array.from({ length: count }, (_, index) =>
          index % labelStep === 0 ? (
            <text key={index} x={x(index)} y={HEIGHT - 8} textAnchor="middle" fontSize={11} fill="var(--color-muted)">
              {index === 0 ? `${t('attempt')} 1` : index + 1}
            </text>
          ) : null,
        )}
        {hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={MARGIN.top} y2={MARGIN.top + innerHeight} stroke="#D5DAE3" />
        )}
        {SERIES.map(({ key, color }) => {
          const values = data[key];
          if (values.length === 0) return null;
          const last = values.length - 1;
          return (
            <g key={key}>
              <polyline
                points={values.map((value, index) => `${x(index)},${y(value)}`).join(' ')}
                fill="none"
                stroke={color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {values.map((value, index) => (
                <Marker key={index} series={key} x={x(index)} y={y(value)} />
              ))}
              <text x={x(last) + 10} y={endLabel[key] + 4} fontSize={12} fontWeight={700} fill="var(--color-ink)">
                {key}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 28,
            left: Math.min(x(hover) + 10, width - 110),
            padding: '6px 10px',
            borderRadius: 8,
            background: 'var(--color-ink)',
            color: '#fff',
            fontSize: 12,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <div>
            {t('attempt')} {hover + 1}
          </div>
          {SERIES.map(({ key }) =>
            data[key][hover] === undefined ? null : (
              <div key={key}>
                {key}: {data[key][hover]}
              </div>
            ),
          )}
        </div>
      )}
      <table className={ui.srOnly}>
        <caption>{t('trend')}</caption>
        <thead>
          <tr>
            <th>{t('attempt')}</th>
            <th>CE</th>
            <th>CO</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: count }, (_, index) => (
            <tr key={index}>
              <td>{index + 1}</td>
              <td>{ce[index] ?? '—'}</td>
              <td>{co[index] ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
