import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import { useOptionalReducedMotion } from '../ThemeProvider';

export interface BlueprintLineSeries {
  key: string;
  label: string;
  values: number[];
  color: string;
  area?: boolean;
  dashed?: boolean;
}

export interface BlueprintLineChartProps {
  labels: string[];
  series: BlueprintLineSeries[];
  height?: number;
  format?: (n: number) => string;
  ticks?: number;
  fromZero?: boolean;
  delayMs?: number;
}

export interface GroupedBarKey {
  key: string;
  label: string;
  color: string;
}

export interface GroupedBarChartProps {
  data: Array<Record<string, string | number>>;
  labelKey?: string;
  keys: GroupedBarKey[];
  height?: number;
  format?: (n: number) => string;
  ticks?: number;
  delayMs?: number;
}

export interface DonutDatum {
  label: string;
  value: number;
  color: string;
}

export interface TactileDonutChartProps {
  data: DonutDatum[];
  size?: number;
  stroke?: number;
  format?: (n: number) => string;
  onHover?: (index: number | null) => void;
  delayMs?: number;
  children?: ReactNode;
}

export interface SparklineProps {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
  delayMs?: number;
}

export interface ActivityHeatmapProps {
  weeks: number[][];
  color?: string;
  delayMs?: number;
  caption?: string;
}

interface Point {
  x: number;
  y: number;
}

function defaultNumberFormat(n: number): string {
  if (!Number.isFinite(n)) return '0';
  return Math.round(n).toLocaleString('en-US');
}

function buildSmoothPath(pts: Point[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(minY, Math.min(maxY, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.max(minY, Math.min(maxY, p2.y - (p3.y - p1.y) / 6));
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

/* =========================================================================
   BlueprintLineChart
   ========================================================================= */
export function BlueprintLineChart({
  labels,
  series,
  height = 240,
  format = defaultNumberFormat,
  ticks = 4,
  fromZero = true,
  delayMs = 0,
}: BlueprintLineChartProps) {
  const uid = useId().replace(/:/g, '');
  const reducedMotion = useOptionalReducedMotion();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const hasData =
    labels.length > 0 &&
    series.length > 0 &&
    series.some((s) => s.values.length > 0);

  if (!hasData) {
    return (
      <div className="sk-chart-wrap">
        <div className="sk-blueprint-well">
          <div className="sk-chart-empty">No chart data available</div>
        </div>
      </div>
    );
  }

  const vbW = 640;
  const vbH = Math.max(160, height);
  const pad = { top: 18, right: 18, bottom: 30, left: 54 };
  const plotW = vbW - pad.left - pad.right;
  const plotH = vbH - pad.top - pad.bottom;

  const allValues = series.flatMap((s) =>
    s.values.slice(0, labels.length).map((v) => (Number.isFinite(v) ? v : 0)),
  );
  const rawMin = fromZero ? 0 : Math.min(...allValues);
  const rawMax = Math.max(...allValues, fromZero ? 0 : -Infinity);
  const safeMin = Number.isFinite(rawMin) ? rawMin : 0;
  const safeMax = Number.isFinite(rawMax) && rawMax > safeMin ? rawMax : safeMin + 1;
  const ySpan = safeMax - safeMin;

  const tickCount = Math.max(2, ticks);
  const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => {
    const frac = i / tickCount;
    const val = safeMin + frac * ySpan;
    const y = pad.top + plotH - frac * plotH;
    return { val, y };
  });

  const xFor = (idx: number) => {
    if (labels.length === 1) return pad.left + plotW / 2;
    return pad.left + (idx / (labels.length - 1)) * plotW;
  };

  const yFor = (val: number) => {
    const safeVal = Number.isFinite(val) ? val : safeMin;
    const frac = (safeVal - safeMin) / ySpan;
    return pad.top + plotH - frac * plotH;
  };

  const activeIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < labels.length ? hoverIdx : null;
  const hoverPct =
    activeIdx !== null
      ? Math.max(18, Math.min(82, (xFor(activeIdx) / vbW) * 100))
      : 50;

  return (
    <div
      className="sk-chart-wrap"
      role="region"
      aria-label="Blueprint line chart"
      style={{
        animation: reducedMotion
          ? undefined
          : `sk-fade-up 0.42s var(--ease) ${delayMs}ms backwards`,
      }}
    >
      <div className="sk-chart-legend">
        {series.map((s) => (
          <span key={s.key} className="sk-chart-legend-item">
            <span
              className={`sk-chart-swatch ${s.dashed ? 'sk-chart-swatch--dashed' : ''}`}
              style={{
                backgroundColor: s.dashed ? 'transparent' : s.color,
                borderColor: s.color,
              }}
            />
            <span>{s.label}</span>
          </span>
        ))}
      </div>

      <div className="sk-blueprint-well">
        <svg
          className="sk-chart-svg"
          viewBox={`0 0 ${vbW} ${vbH}`}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            {series.map((s) => (
              <linearGradient
                key={s.key}
                id={`bp-grad-${uid}-${s.key}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={s.color} stopOpacity="0.24" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
              </linearGradient>
            ))}
          </defs>

          {/* Horizontal Gridlines & Y Axis */}
          {yTicks.map((t, idx) => (
            <g key={idx}>
              <line
                className="sk-chart-gridline"
                x1={pad.left}
                y1={t.y}
                x2={vbW - pad.right}
                y2={t.y}
              />
              <text
                className="sk-chart-axis-text"
                x={pad.left - 8}
                y={t.y}
                textAnchor="end"
                dominantBaseline="central"
              >
                {format(t.val)}
              </text>
            </g>
          ))}

          {/* X Axis Labels */}
          {labels.map((lbl, idx) => {
            const step = labels.length > 9 ? Math.ceil(labels.length / 6) : 1;
            if (idx % step !== 0 && idx !== labels.length - 1) return null;
            return (
              <text
                key={`${lbl}-${idx}`}
                className="sk-chart-axis-text"
                x={xFor(idx)}
                y={vbH - 8}
                textAnchor="middle"
              >
                {lbl}
              </text>
            );
          })}

          {/* Area fills & Line paths */}
          {series.map((s) => {
            const pts: Point[] = labels.map((_, idx) => ({
              x: xFor(idx),
              y: yFor(s.values[idx] ?? safeMin),
            }));
            const linePath = buildSmoothPath(pts);
            const baselineY = pad.top + plotH;
            const areaPath =
              pts.length >= 2
                ? `${linePath} L ${pts[pts.length - 1].x.toFixed(2)} ${baselineY.toFixed(2)} L ${pts[0].x.toFixed(2)} ${baselineY.toFixed(2)} Z`
                : '';

            return (
              <g key={s.key}>
                {s.area && areaPath ? (
                  <path
                    d={areaPath}
                    fill={`url(#bp-grad-${uid}-${s.key})`}
                  />
                ) : null}
                {pts.length >= 2 ? (
                  <path
                    d={linePath}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={s.dashed ? 2 : 2.5}
                    strokeDasharray={s.dashed ? '6 5' : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null}
                {pts.map((pt, i) => {
                  const isActive = activeIdx === i;
                  if (pts.length > 1 && !isActive) return null;
                  return (
                    <circle
                      key={i}
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 5 : 4}
                      fill="#fffdf8"
                      stroke={s.color}
                      strokeWidth="2.5"
                    />
                  );
                })}
              </g>
            );
          })}

          {/* Vertical Hover Crosshair */}
          {activeIdx !== null ? (
            <line
              className="sk-chart-crosshair"
              x1={xFor(activeIdx)}
              y1={pad.top}
              x2={xFor(activeIdx)}
              y2={pad.top + plotH}
            />
          ) : null}

          {/* Column Hover Hit Areas */}
          {labels.map((lbl, idx) => {
            const colWidth = labels.length === 1 ? plotW : plotW / (labels.length - 1);
            const xStart =
              labels.length === 1
                ? pad.left
                : Math.max(pad.left, xFor(idx) - colWidth / 2);
            const xEnd =
              labels.length === 1
                ? pad.left + plotW
                : Math.min(pad.left + plotW, xFor(idx) + colWidth / 2);
            return (
              <rect
                key={`hit-${lbl}-${idx}`}
                x={xStart}
                y={pad.top}
                width={Math.max(4, xEnd - xStart)}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseMove={() => setHoverIdx(idx)}
              />
            );
          })}
        </svg>

        {activeIdx !== null ? (
          <div
            className="sk-chart-tooltip"
            style={{ left: `${hoverPct}%` }}
            role="status"
          >
            <div className="sk-chart-tooltip-title">{labels[activeIdx]}</div>
            {series.map((s) => (
              <div key={s.key} className="sk-chart-tooltip-row">
                <span className="sk-chart-tooltip-label">
                  <span
                    className="sk-chart-tooltip-dot"
                    style={{ background: s.color }}
                  />
                  {s.label}
                </span>
                <span className="sk-chart-tooltip-val">
                  {format(s.values[activeIdx] ?? 0)}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* =========================================================================
   GroupedBarChart
   ========================================================================= */
export function GroupedBarChart({
  data,
  labelKey = 'label',
  keys,
  height = 220,
  format = defaultNumberFormat,
  ticks = 4,
  delayMs = 0,
}: GroupedBarChartProps) {
  const uid = useId().replace(/:/g, '');
  const reducedMotion = useOptionalReducedMotion();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (data.length === 0 || keys.length === 0) {
    return (
      <div className="sk-chart-wrap">
        <div className="sk-blueprint-well">
          <div className="sk-chart-empty">No bar chart data available</div>
        </div>
      </div>
    );
  }

  const vbW = 640;
  const vbH = Math.max(160, height);
  const pad = { top: 18, right: 16, bottom: 30, left: 48 };
  const plotW = vbW - pad.left - pad.right;
  const plotH = vbH - pad.top - pad.bottom;

  let maxVal = 0;
  for (const row of data) {
    for (const k of keys) {
      const v = Number(row[k.key] ?? 0);
      if (Number.isFinite(v) && v > maxVal) {
        maxVal = v;
      }
    }
  }
  const safeMax = maxVal > 0 ? maxVal : 1;
  const tickCount = Math.max(2, ticks);
  const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => {
    const frac = i / tickCount;
    return {
      val: frac * safeMax,
      y: pad.top + plotH - frac * plotH,
    };
  });

  const groupW = plotW / data.length;
  const innerGroupW = Math.min(groupW * 0.68, keys.length * 28);
  const barGap = 4;
  const barW = Math.max(
    8,
    (innerGroupW - barGap * Math.max(0, keys.length - 1)) / keys.length,
  );

  const activeIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < data.length ? hoverIdx : null;
  const hoverCenter =
    activeIdx !== null ? pad.left + activeIdx * groupW + groupW / 2 : vbW / 2;
  const hoverPct = Math.max(18, Math.min(82, (hoverCenter / vbW) * 100));

  return (
    <div
      className="sk-chart-wrap sk-bar-chart"
      role="region"
      aria-label="Grouped bar chart"
      style={{
        animation: reducedMotion
          ? undefined
          : `sk-fade-up 0.42s var(--ease) ${delayMs}ms backwards`,
      }}
    >
      <div className="sk-chart-legend">
        {keys.map((k) => (
          <span key={k.key} className="sk-chart-legend-item">
            <span
              className="sk-chart-swatch sk-chart-swatch--box"
              style={{ backgroundColor: k.color }}
            />
            <span>{k.label}</span>
          </span>
        ))}
      </div>

      <div className="sk-blueprint-well">
        <svg
          className="sk-chart-svg"
          viewBox={`0 0 ${vbW} ${vbH}`}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={`bar-sheen-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
              <stop offset="38%" stopColor="#ffffff" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.14" />
            </linearGradient>
          </defs>

          {yTicks.map((t, i) => (
            <g key={i}>
              <line
                className="sk-chart-gridline"
                x1={pad.left}
                y1={t.y}
                x2={vbW - pad.right}
                y2={t.y}
              />
              <text
                className="sk-chart-axis-text"
                x={pad.left - 8}
                y={t.y}
                textAnchor="end"
                dominantBaseline="central"
              >
                {format(t.val)}
              </text>
            </g>
          ))}

          {data.map((row, idx) => {
            const gx = pad.left + idx * groupW;
            const totalBarsW =
              keys.length * barW + Math.max(0, keys.length - 1) * barGap;
            const startX = gx + (groupW - totalBarsW) / 2;
            const groupLabel = String(row[labelKey] ?? '');
            const isActive = activeIdx === idx;

            return (
              <g
                key={`${groupLabel}-${idx}`}
                className="sk-bar-group"
                onMouseEnter={() => setHoverIdx(idx)}
              >
                {isActive ? (
                  <rect
                    x={gx + 4}
                    y={pad.top}
                    width={Math.max(4, groupW - 8)}
                    height={plotH}
                    rx={4}
                    fill="rgba(46, 81, 133, 0.08)"
                  />
                ) : null}

                {keys.map((k, kIdx) => {
                  const raw = Number(row[k.key] ?? 0);
                  const val = Number.isFinite(raw) ? Math.max(0, raw) : 0;
                  const barH = (val / safeMax) * plotH;
                  const bx = startX + kIdx * (barW + barGap);
                  const by = pad.top + plotH - barH;
                  return (
                    <g key={k.key}>
                      <rect
                        className="sk-bar-rect"
                        x={bx}
                        y={by}
                        width={barW}
                        height={Math.max(0, barH)}
                        rx={3}
                        fill={k.color}
                      />
                      {barH > 2 ? (
                        <rect
                          x={bx}
                          y={by}
                          width={barW}
                          height={barH}
                          rx={3}
                          fill={`url(#bar-sheen-${uid})`}
                          pointerEvents="none"
                        />
                      ) : null}
                    </g>
                  );
                })}

                <text
                  className="sk-chart-axis-text"
                  x={gx + groupW / 2}
                  y={vbH - 8}
                  textAnchor="middle"
                >
                  {groupLabel}
                </text>

                <rect
                  x={gx}
                  y={pad.top}
                  width={groupW}
                  height={plotH}
                  fill="transparent"
                />
              </g>
            );
          })}
        </svg>

        {activeIdx !== null ? (
          <div
            className="sk-chart-tooltip"
            style={{ left: `${hoverPct}%` }}
            role="status"
          >
            <div className="sk-chart-tooltip-title">
              {String(data[activeIdx][labelKey] ?? '')}
            </div>
            {keys.map((k) => (
              <div key={k.key} className="sk-chart-tooltip-row">
                <span className="sk-chart-tooltip-label">
                  <span
                    className="sk-chart-tooltip-dot"
                    style={{ background: k.color }}
                  />
                  {k.label}
                </span>
                <span className="sk-chart-tooltip-val">
                  {format(Number(data[activeIdx][k.key] ?? 0))}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* =========================================================================
   TactileDonutChart
   ========================================================================= */
export function TactileDonutChart({
  data,
  size = 180,
  stroke = 26,
  format = defaultNumberFormat,
  onHover,
  delayMs = 0,
  children,
}: TactileDonutChartProps) {
  const reducedMotion = useOptionalReducedMotion();
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const sanitized = data.map((d) => ({
    ...d,
    value: Number.isFinite(d.value) && d.value > 0 ? d.value : 0,
  }));
  const total = sanitized.reduce((acc, d) => acc + d.value, 0);
  const positiveCount = sanitized.filter((d) => d.value > 0).length;

  const r = Math.max(16, (size - stroke - 8) / 2);
  const c = 2 * Math.PI * r;
  const cx = size / 2;
  const cy = size / 2;
  const centerSize = Math.max(40, size - stroke * 2 - 14);

  const handleSelect = (idx: number | null) => {
    setActiveIdx(idx);
    onHover?.(idx);
  };

  let offsetAcc = 0;
  const gap = positiveCount > 1 ? Math.min(4, c * 0.01) : 0;

  return (
    <div
      className="sk-donut"
      style={{
        width: size,
        height: size,
        animation: reducedMotion
          ? undefined
          : `sk-pop-in 0.42s var(--ease) ${delayMs}ms backwards`,
      }}
      onMouseLeave={() => handleSelect(null)}
      role="region"
      aria-label="Donut breakdown chart"
    >
      <svg
        className="sk-donut-svg"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
      >
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="rgba(58, 48, 38, 0.1)"
          strokeWidth={stroke}
        />

        {total > 0
          ? sanitized.map((seg, idx) => {
              if (seg.value <= 0) return null;
              const segLen = (seg.value / total) * c;
              const drawLen = Math.max(0.5, segLen - gap);
              const dashOffset = -offsetAcc;
              offsetAcc += segLen;
              const isHovered = activeIdx === idx;
              const dimmed = activeIdx !== null && activeIdx !== idx;

              return (
                <circle
                  key={`${seg.label}-${idx}`}
                  className="sk-donut-seg"
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHovered ? stroke + 4 : stroke}
                  strokeDasharray={`${drawLen.toFixed(2)} ${(c - drawLen).toFixed(2)}`}
                  strokeDashoffset={dashOffset.toFixed(2)}
                  opacity={dimmed ? 0.58 : 1}
                  tabIndex={0}
                  aria-label={`${seg.label}: ${format(seg.value)}`}
                  onMouseEnter={() => handleSelect(idx)}
                  onFocus={() => handleSelect(idx)}
                  onBlur={() => handleSelect(null)}
                />
              );
            })
          : null}
      </svg>

      <div
        className="sk-donut-center"
        style={{ width: centerSize, height: centerSize }}
      >
        {children !== undefined ? (
          children
        ) : activeIdx !== null && sanitized[activeIdx] ? (
          <>
            <span className="sk-donut-center-val">
              {format(sanitized[activeIdx].value)}
            </span>
            <span className="sk-donut-center-lbl">
              {sanitized[activeIdx].label}
            </span>
          </>
        ) : (
          <>
            <span className="sk-donut-center-val">{format(total)}</span>
            <span className="sk-donut-center-lbl">Total</span>
          </>
        )}
      </div>
    </div>
  );
}

/* =========================================================================
   Sparkline
   ========================================================================= */
export function Sparkline({
  values,
  color = 'var(--accent)',
  width = 88,
  height = 28,
  delayMs = 0,
}: SparklineProps) {
  const uid = useId().replace(/:/g, '');
  const reducedMotion = useOptionalReducedMotion();

  if (values.length === 0) {
    return (
      <svg
        className="sk-sparkline"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
      />
    );
  }

  const clean = values.map((v) => (Number.isFinite(v) ? v : 0));
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const padX = 3;
  const padY = 4;
  const innerW = Math.max(4, width - padX * 2);
  const innerH = Math.max(4, height - padY * 2);

  const pts: Point[] =
    clean.length === 1
      ? [
          { x: padX, y: padY + innerH / 2 },
          { x: padX + innerW, y: padY + innerH / 2 },
        ]
      : clean.map((v, i) => {
          const x = padX + (i / (clean.length - 1)) * innerW;
          const y =
            max === min
              ? padY + innerH / 2
              : padY + innerH - ((v - min) / (max - min)) * innerH;
          return { x, y };
        });

  const linePath = buildSmoothPath(pts);
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(2)} ${height} L ${pts[0].x.toFixed(2)} ${height} Z`;
  const last = pts[pts.length - 1];

  return (
    <svg
      className="sk-sparkline"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`spark-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.24" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#spark-${uid})`} />
      <path
        className={reducedMotion ? undefined : 'sk-sparkline-path'}
        style={{ '--spark-delay': `${delayMs}ms` } as CSSProperties}
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="2.6" fill={color} />
    </svg>
  );
}

/* =========================================================================
   ActivityHeatmap
   ========================================================================= */
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const HEAT_LEVEL_PCT = [0, 24, 48, 74, 100] as const;

export function ActivityHeatmap({
  weeks,
  color = 'var(--accent)',
  delayMs = 0,
  caption,
}: ActivityHeatmapProps) {
  const reducedMotion = useOptionalReducedMotion();
  const [hovered, setHovered] = useState<{
    week: number;
    day: number;
    count: number;
  } | null>(null);

  if (weeks.length === 0) {
    return (
      <div className="sk-heatmap">
        <div className="sk-heatmap-well">
          <div className="sk-chart-empty">No activity logged</div>
        </div>
      </div>
    );
  }

  const flat = weeks.flat().map((n) => (Number.isFinite(n) && n > 0 ? n : 0));
  const maxCount = Math.max(1, ...flat);

  const levelFor = (count: number): number => {
    if (count <= 0) return 0;
    const ratio = count / maxCount;
    if (ratio <= 0.25) return 1;
    if (ratio <= 0.5) return 2;
    if (ratio <= 0.75) return 3;
    return 4;
  };

  const bgForLevel = (lvl: number): string => {
    if (lvl === 0) return '#e5dccb';
    const pct = HEAT_LEVEL_PCT[lvl];
    return `color-mix(in srgb, ${color} ${pct}%, #ebe3d3)`;
  };

  return (
    <div
      className="sk-heatmap"
      role="region"
      aria-label={caption ?? 'Activity heatmap'}
      style={{
        animation: reducedMotion
          ? undefined
          : `sk-fade-up 0.42s var(--ease) ${delayMs}ms backwards`,
      }}
    >
      <div className="sk-heatmap-well">
        <div
          className="sk-heatmap-grid"
          onMouseLeave={() => setHovered(null)}
        >
          {weeks.map((days, wIdx) => (
            <div key={wIdx} className="sk-heatmap-col">
              {Array.from({ length: 7 }, (_, dIdx) => {
                const raw = days[dIdx] ?? 0;
                const count = Number.isFinite(raw) && raw > 0 ? raw : 0;
                const lvl = levelFor(count);
                const dayLabel = DAY_NAMES[dIdx % 7];
                const title = `${count} ${count === 1 ? 'activity' : 'activities'} · Week ${wIdx + 1}, ${dayLabel}`;
                return (
                  <div
                    key={dIdx}
                    className="sk-heatmap-tile"
                    style={{ background: bgForLevel(lvl) }}
                    title={title}
                    aria-label={title}
                    tabIndex={0}
                    onMouseEnter={() =>
                      setHovered({ week: wIdx, day: dIdx, count })
                    }
                    onFocus={() =>
                      setHovered({ week: wIdx, day: dIdx, count })
                    }
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="sk-heatmap-footer">
        <span>
          {hovered
            ? `${hovered.count} ${hovered.count === 1 ? 'touch' : 'touches'} · Week ${hovered.week + 1}, ${DAY_NAMES[hovered.day % 7]}`
            : caption ?? `${weeks.length}-week activity cadence`}
        </span>
        <span className="sk-heatmap-legend" aria-hidden="true">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((lvl) => (
            <span
              key={lvl}
              className="sk-heatmap-swatch"
              style={{ background: bgForLevel(lvl) }}
            />
          ))}
          <span>More</span>
        </span>
      </div>
    </div>
  );
}
