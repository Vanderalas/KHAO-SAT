import React, { useState } from 'react';
import { CohortSummary, QuestionStats } from '../types/survey';
import { getCohortColor, QUESTION_KEYS, QUESTION_LABELS } from '../utils/surveyAnalytics';

interface CohortMeanProfileChartProps {
  summaries: CohortSummary[];
}

export const CohortMeanProfileChart: React.FC<CohortMeanProfileChartProps> = ({ summaries }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 760;
  const height = 290;
  const padLeft = 44;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 38;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const yTicks = [1, 2, 3, 4, 5];
  const getX = (idx: number) => padLeft + (idx / (QUESTION_KEYS.length - 1)) * innerW;
  const getY = (val: number) => padTop + innerH - ((val - 1) / 4) * innerH;

  return (
    <div className="relative w-full">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
          {summaries.map((s) => {
            const color = getCohortColor(s.cohort);
            return (
              <div key={s.cohort} className="flex items-center gap-2">
                <span
                  className="inline-block w-3 h-0.5 rounded-full"
                  style={{ backgroundColor: color.hex }}
                />
                <span className="font-medium text-slate-800">{s.cohort}</span>
                <span className="font-mono tabular-nums text-slate-500">
                  (n={s.valid})
                </span>
              </div>
            );
          })}
        </div>
        <span className="text-xs text-slate-500 font-mono tabular-nums">
          Thang đo Likert 1.00 – 5.00
        </span>
      </div>

      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[560px] select-none"
          role="img"
          aria-label="Biểu đồ đường điểm trung bình Câu 1 đến Câu 10 theo đối tượng"
        >
          {/* Horizontal gridlines */}
          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={tick === 3 ? '#CBD5E1' : '#E2E8F0'}
                  strokeDasharray={tick === 3 ? '4 4' : undefined}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[11px] font-mono tabular-nums"
                >
                  {tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Hovered column guide */}
          {hoveredIdx !== null && (
            <line
              x1={getX(hoveredIdx)}
              y1={padTop}
              x2={getX(hoveredIdx)}
              y2={height - padBottom}
              stroke="#94A3B8"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
          )}

          {/* Lines & Points per Cohort */}
          {summaries.map((summary) => {
            const color = getCohortColor(summary.cohort).hex;
            const points = summary.questionStats.map((qs, idx) => ({
              x: getX(idx),
              y: getY(qs.mean || 1),
              mean: qs.mean,
              sd: qs.sd,
            }));

            const pathD = points
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
              .join(' ');

            return (
              <g key={summary.cohort}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={color}
                  strokeWidth={2.25}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {points.map((p, idx) => {
                  const isActive = hoveredIdx === idx;
                  return (
                    <circle
                      key={idx}
                      cx={p.x}
                      cy={p.y}
                      r={isActive ? 5.5 : 3.5}
                      fill={isActive ? '#FFFFFF' : color}
                      stroke={color}
                      strokeWidth={isActive ? 2.5 : 1.5}
                    />
                  );
                })}
              </g>
            );
          })}

          {/* X-axis labels */}
          {QUESTION_KEYS.map((qk, idx) => {
            const x = getX(idx);
            const isHovered = hoveredIdx === idx;
            return (
              <g key={qk}>
                <text
                  x={x}
                  y={height - 12}
                  textAnchor="middle"
                  className={`text-[11px] font-medium ${
                    isHovered ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                  }`}
                >
                  {QUESTION_LABELS[qk]}
                </text>
              </g>
            );
          })}

          {/* Invisible hit columns for crisp hover */}
          {QUESTION_KEYS.map((qk, idx) => {
            const colW = innerW / (QUESTION_KEYS.length - 1);
            const x = getX(idx) - colW / 2;
            return (
              <rect
                key={qk}
                x={Math.max(padLeft - 12, x)}
                y={padTop}
                width={colW}
                height={innerH + padBottom}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>

        {/* Live hover readout bar below chart (never clips, zero overlap) */}
        <div className="mt-2 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs min-h-[34px]">
          {hoveredIdx !== null ? (
            <>
              <span className="font-medium text-slate-800">
                {QUESTION_LABELS[QUESTION_KEYS[hoveredIdx]]} · Chi tiết điểm trung bình & độ lệch chuẩn:
              </span>
              <div className="flex flex-wrap items-center gap-5">
                {summaries.map((s) => {
                  const st = s.questionStats[hoveredIdx];
                  const c = getCohortColor(s.cohort);
                  return (
                    <span key={s.cohort} className="flex items-center gap-1.5 font-mono tabular-nums">
                      <span
                        className="inline-block w-2 h-2 rounded-xs"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="font-sans text-slate-600">{s.cohort}:</span>
                      <span className="font-semibold text-slate-900">{st.mean.toFixed(2)}</span>
                      <span className="text-slate-400">± {st.sd.toFixed(2)}</span>
                    </span>
                  );
                })}
              </div>
            </>
          ) : (
            <span className="text-slate-400">
              Di chuột vào từng cột câu hỏi (Câu 1 – Câu 10) để xem giá trị trung bình và độ lệch chuẩn chi tiết.
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

interface LikertStackedBarProps {
  stat: QuestionStats;
}

const LIKERT_SEGMENTS: { level: 1 | 2 | 3 | 4 | 5; label: string; color: string }[] = [
  { level: 1, label: 'Mức 1 (Rất KĐÝ)', color: '#DC2626' },
  { level: 2, label: 'Mức 2 (Không ĐÝ)', color: '#F97316' },
  { level: 3, label: 'Mức 3 (Phân vân)', color: '#94A3B8' },
  { level: 4, label: 'Mức 4 (Đồng ý)', color: '#0EA5E9' },
  { level: 5, label: 'Mức 5 (Rất ĐÝ)', color: '#16A34A' },
];

export const LikertStackedBar: React.FC<LikertStackedBarProps> = ({ stat }) => {
  const [hoveredLevel, setHoveredLevel] = useState<number | null>(null);
  const total = stat.count || 1;

  return (
    <div className="w-full">
      <div className="flex h-6 w-full overflow-hidden rounded border border-slate-200 bg-slate-100">
        {LIKERT_SEGMENTS.map((seg) => {
          const count = stat.distribution[seg.level];
          const pct = (count / total) * 100;
          if (pct <= 0) return null;
          const isHovered = hoveredLevel === seg.level;
          return (
            <div
              key={seg.level}
              onMouseEnter={() => setHoveredLevel(seg.level)}
              onMouseLeave={() => setHoveredLevel(null)}
              style={{ width: `${pct}%`, backgroundColor: seg.color }}
              className={`h-full flex items-center justify-center text-[11px] font-mono tabular-nums text-white transition-opacity ${
                hoveredLevel !== null && !isHovered ? 'opacity-65' : 'opacity-100'
              }`}
              title={`${seg.label}: ${count} (${pct.toFixed(1)}%)`}
            >
              {pct >= 7 ? `${pct.toFixed(0)}%` : ''}
            </div>
          );
        })}
      </div>
      {hoveredLevel !== null && (
        <div className="mt-1.5 text-[11px] text-slate-600 font-mono tabular-nums flex items-center gap-2">
          <span
            className="inline-block w-2 h-2 rounded-xs"
            style={{
              backgroundColor: LIKERT_SEGMENTS.find((s) => s.level === hoveredLevel)?.color,
            }}
          />
          <span>
            {LIKERT_SEGMENTS.find((s) => s.level === hoveredLevel)?.label}:{' '}
            <strong className="text-slate-900">
              {stat.distribution[hoveredLevel as 1 | 2 | 3 | 4 | 5]}
            </strong>{' '}
            phiếu ({((stat.distribution[hoveredLevel as 1 | 2 | 3 | 4 | 5] / total) * 100).toFixed(1)}%)
          </span>
        </div>
      )}
    </div>
  );
};
