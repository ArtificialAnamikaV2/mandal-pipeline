import { useState, type CSSProperties, type MouseEvent } from 'react';
import { useOptionalReducedMotion } from '../ThemeProvider';

export interface GaugeZone {
  from: number;
  to: number;
  color: string;
}

export interface AnalogGaugeProps {
  value: number;
  size?: number;
  label?: string;
  unit?: string;
  marks?: number[];
  max?: number;
  zones?: GaugeZone[];
  delayMs?: number;
}

const MIN_DEG = -122;
const MAX_DEG = 122;
const SWEEP_DEG = MAX_DEG - MIN_DEG;

function polarPoint(cx: number, cy: number, r: number, degFromTop: number) {
  const rad = ((degFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = polarPoint(cx, cy, r, startDeg);
  const end = polarPoint(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function AnalogGauge({
  value,
  size = 180,
  label,
  unit = '',
  marks,
  max = 100,
  zones,
  delayMs = 0,
}: AnalogGaugeProps) {
  const reducedMotion = useOptionalReducedMotion();
  const [glare, setGlare] = useState<{ x: number; y: number }>({ x: 32, y: 26 });

  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const safeValue = Number.isFinite(value) ? value : 0;
  const clamped = Math.max(0, Math.min(safeMax, safeValue));
  const ratio = clamped / safeMax;
  const needleDeg = MIN_DEG + ratio * SWEEP_DEG;

  const resolvedZones: GaugeZone[] = zones ?? [
    { from: 0, to: safeMax * 0.5, color: '#a2372c' },
    { from: safeMax * 0.5, to: safeMax * 0.85, color: '#c88a2b' },
    { from: safeMax * 0.85, to: safeMax, color: '#2f6b4f' },
  ];

  const resolvedMarks =
    marks && marks.length > 0
      ? marks
      : [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * safeMax));

  const vb = 160;
  const cx = vb / 2;
  const cy = vb / 2;
  const zoneR = 61;
  const outerTickR = 67;
  const majorInnerR = 54;
  const minorInnerR = 60;
  const labelR = 42;

  const minorTicks = Array.from({ length: 25 }, (_, idx) => {
    const deg = MIN_DEG + (idx / 24) * SWEEP_DEG;
    const p1 = polarPoint(cx, cy, outerTickR, deg);
    const p2 = polarPoint(cx, cy, minorInnerR, deg);
    return { idx, p1, p2 };
  });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(12, Math.min(88, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(12, Math.min(88, ((e.clientY - rect.top) / rect.height) * 100));
    setGlare({ x, y });
  };

  const handleMouseLeave = () => {
    if (!reducedMotion) {
      setGlare({ x: 32, y: 26 });
    }
  };

  const needleStyle = {
    '--needle-deg': `${needleDeg.toFixed(2)}deg`,
    '--gauge-delay': `${delayMs}ms`,
  } as CSSProperties;

  const glassStyle = {
    '--glare-x': `${glare.x.toFixed(1)}%`,
    '--glare-y': `${glare.y.toFixed(1)}%`,
  } as CSSProperties;

  const displayNumber =
    Math.abs(safeValue - Math.round(safeValue)) < 0.05
      ? Math.round(safeValue).toLocaleString()
      : safeValue.toFixed(1);

  return (
    <div
      className="sk-gauge"
      role="meter"
      aria-label={label ?? 'Analog gauge'}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Number(clamped.toFixed(2))}
      aria-valuetext={`${displayNumber}${unit}`}
    >
      <div
        className="sk-gauge-bezel"
        style={{ width: size, height: size }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <div className="sk-gauge-dial">
          <svg
            className="sk-gauge-svg"
            viewBox={`0 0 ${vb} ${vb}`}
            aria-hidden="true"
          >
            {/* Track background arc */}
            <path
              d={describeArc(cx, cy, zoneR, MIN_DEG, MAX_DEG)}
              fill="none"
              stroke="rgba(58, 48, 38, 0.12)"
              strokeWidth="6.5"
              strokeLinecap="round"
            />

            {/* Color zones */}
            {resolvedZones.map((zone, i) => {
              const from = Math.max(0, Math.min(safeMax, zone.from));
              const to = Math.max(0, Math.min(safeMax, zone.to));
              if (to <= from) return null;
              const startDeg = MIN_DEG + (from / safeMax) * SWEEP_DEG;
              const endDeg = MIN_DEG + (to / safeMax) * SWEEP_DEG;
              return (
                <path
                  key={`${from}-${to}-${i}`}
                  d={describeArc(cx, cy, zoneR, startDeg, endDeg)}
                  fill="none"
                  stroke={zone.color}
                  strokeOpacity={0.78}
                  strokeWidth="6.5"
                  strokeLinecap={i === 0 || i === resolvedZones.length - 1 ? 'round' : 'butt'}
                />
              );
            })}

            {/* Minor ticks */}
            {minorTicks.map((t) => (
              <line
                key={t.idx}
                x1={t.p1.x}
                y1={t.p1.y}
                x2={t.p2.x}
                y2={t.p2.y}
                stroke="rgba(58, 48, 38, 0.32)"
                strokeWidth="1"
              />
            ))}

            {/* Major ticks & labels */}
            {resolvedMarks.map((mark, idx) => {
              const mClamped = Math.max(0, Math.min(safeMax, mark));
              const deg = MIN_DEG + (mClamped / safeMax) * SWEEP_DEG;
              const outer = polarPoint(cx, cy, outerTickR, deg);
              const inner = polarPoint(cx, cy, majorInnerR, deg);
              const txt = polarPoint(cx, cy, labelR, deg);
              return (
                <g key={`${mark}-${idx}`}>
                  <line
                    x1={outer.x}
                    y1={outer.y}
                    x2={inner.x}
                    y2={inner.y}
                    stroke="#2f271f"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <text
                    x={txt.x}
                    y={txt.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="var(--mono)"
                    fill="#473d33"
                  >
                    {mark}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Digital readout window inside dial */}
          <div className="sk-gauge-readout">
            <span
              className="sk-gauge-val"
              style={{ fontSize: Math.max(11, Math.round(size * 0.095)) }}
            >
              {displayNumber}
              {unit}
            </span>
          </div>

          {/* Spring-loaded needle + brass center cap */}
          <div
            className={
              reducedMotion
                ? 'sk-gauge-needle-wrap'
                : 'sk-gauge-needle-wrap sk-gauge-needle-wrap--animated'
            }
            style={needleStyle}
          >
            <div className="sk-gauge-needle" />
            <div className="sk-gauge-counterweight" />
          </div>
          <div className="sk-gauge-hub" />
          <div className="sk-gauge-glass" style={glassStyle} />
        </div>
      </div>

      {label ? <div className="sk-gauge-label">{label}</div> : null}
    </div>
  );
}
