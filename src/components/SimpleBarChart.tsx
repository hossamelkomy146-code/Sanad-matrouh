import { useState } from 'react';

export interface SimpleBarSeries {
  key: string;
  name: string;
  color: string;
}

export interface SimpleBarDatum {
  label: string;
  color?: string;
  [key: string]: string | number | undefined;
}

interface SimpleBarChartProps {
  data: SimpleBarDatum[];
  series: SimpleBarSeries[];
  height?: number;
  formatValue?: (val: number) => string;
  tooltipPrefix?: string;
}

function formatAxisTick(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(Math.round(value));
}

export function SimpleBarChart({
  data,
  series,
  height = 250,
  formatValue = (v) => String(v),
  tooltipPrefix,
}: SimpleBarChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data.length) {
    return (
      <div
        className="w-full flex items-center justify-center text-xs text-slate-400"
        style={{ height }}
      >
        لا توجد بيانات لعرضها
      </div>
    );
  }

  let rawMax = 0;
  for (const row of data) {
    for (const s of series) {
      const v = Number(row[s.key] ?? 0);
      if (v > rawMax) rawMax = v;
    }
  }
  const maxVal = rawMax > 0 ? rawMax * 1.12 : 100;
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((ratio) => Math.round(maxVal * ratio));
  const chartHeight = Math.max(150, height - 58);
  const hoveredRow = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="relative w-full select-none" style={{ minHeight: height }}>
      {/* Legend for multi-series charts */}
      {series.length > 1 && (
        <div className="flex flex-wrap items-center justify-end gap-3 mb-2 text-[11px] text-slate-600" dir="rtl">
          {series.map((s) => (
            <div key={s.key} className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                style={{ backgroundColor: s.color }}
              />
              <span className="font-semibold">{s.name}</span>
            </div>
          ))}
        </div>
      )}

      {/* Active hover tooltip banner */}
      {hoveredRow && (
        <div
          dir="rtl"
          className="absolute top-1 left-2 z-10 pointer-events-none bg-white/95 backdrop-blur-sm border border-slate-200 shadow-md rounded-xl px-3 py-2 text-xs"
        >
          <div className="font-bold text-[#13202C] mb-1">
            {tooltipPrefix ? `${tooltipPrefix}: ${hoveredRow.label}` : hoveredRow.label}
          </div>
          <div className="space-y-0.5">
            {series.map((s) => {
              const val = Number(hoveredRow[s.key] ?? 0);
              const swatch = series.length === 1 && hoveredRow.color ? hoveredRow.color : s.color;
              return (
                <div key={s.key} className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span
                      className="w-2 h-2 rounded-full inline-block"
                      style={{ backgroundColor: swatch }}
                    />
                    <span>{s.name}</span>
                  </span>
                  <span className="font-mono-nums font-bold text-[#13202C] tabular-nums">
                    {formatValue(val)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Plot area */}
      <div className="flex items-stretch gap-2" dir="ltr">
        {/* Y-Axis labels */}
        <div
          className="flex flex-col justify-between text-[10px] text-slate-400 font-mono-nums text-right pr-1 shrink-0 w-10"
          style={{ height: chartHeight }}
        >
          {ticks.map((t, i) => (
            <span key={i} className="leading-none">
              {formatAxisTick(t)}
            </span>
          ))}
        </div>

        {/* Grid + Bars */}
        <div className="flex-1 min-w-0">
          <div
            className="relative border-b border-slate-200"
            style={{ height: chartHeight }}
          >
            {/* Horizontal dashed gridlines */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
              {ticks.map((_, i) => (
                <div
                  key={i}
                  className={i === ticks.length - 1 ? '' : 'border-t border-dashed border-slate-200/80'}
                />
              ))}
            </div>

            {/* Bar groups */}
            <div className="relative h-full flex items-end justify-around gap-1.5 px-1.5">
              {data.map((row, idx) => {
                const isHovered = hoveredIdx === idx;
                return (
                  <div
                    key={`${row.label}-${idx}`}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => setHoveredIdx(isHovered ? null : idx)}
                    className={`flex-1 max-w-[76px] h-full flex items-end justify-center gap-1 px-0.5 rounded-t-md transition-colors cursor-pointer ${
                      isHovered ? 'bg-slate-100/70' : ''
                    }`}
                  >
                    {series.map((s) => {
                      const val = Math.max(0, Number(row[s.key] ?? 0));
                      const pct = rawMax > 0 ? Math.max(val > 0 ? 3 : 0, (val / maxVal) * 100) : 0;
                      const barColor =
                        series.length === 1 && row.color ? row.color : s.color;
                      return (
                        <div
                          key={s.key}
                          className="flex-1 max-w-[26px] rounded-t-md transition-all duration-300"
                          style={{
                            height: `${pct}%`,
                            backgroundColor: barColor,
                            opacity: hoveredIdx !== null && !isHovered ? 0.55 : 1,
                          }}
                          title={`${row.label} — ${s.name}: ${formatValue(val)}`}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* X-Axis labels */}
          <div className="flex items-start justify-around gap-1.5 px-1.5 pt-2">
            {data.map((row, idx) => (
              <div
                key={`${row.label}-lbl-${idx}`}
                className="flex-1 max-w-[76px] text-center text-[10px] sm:text-[11px] font-medium text-slate-600 leading-tight truncate"
                title={row.label}
              >
                {row.label}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
