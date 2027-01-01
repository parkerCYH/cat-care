import { useMessages } from '@/i18n/language';
import type { SVGProps } from 'react';
import type { GetApiV1CatCareCatsCatIdTimeline200ItemsItem as TimelineItem } from '@/api/generated/model';
import { fromDayNumber, toDayNumber } from '@/lib/date';
import { TIMELINE_TYPES, type TimelineType } from '@/lib/timeline';
import { DOT_TYPES, PLOT, tickDays, WIDTH, type Range } from './chartScale';

const LINE = { top: 20, bottom: 200 };
const DOT_ROW_TOP = 222;
const DOT_ROW_GAP = 18;
const LAST_DOT_ROW_Y = DOT_ROW_TOP + (DOT_TYPES.length - 1) * DOT_ROW_GAP;
const HEIGHT = LAST_DOT_ROW_Y + 24;
const TICK_Y = LAST_DOT_ROW_Y + 22;
const SELECTED_LINE_BOTTOM = LAST_DOT_ROW_Y + 10;

export interface DatedItem {
  item: TimelineItem;
  day: number;
}

function pickLineWeights(dated: DatedItem[], start: number, end: number) {
  const weights = dated
    .flatMap(({ item, day }) =>
      item.type === 'weight' ? [{ id: item.id, day, kg: item.weightGrams / 1000 }] : [],
    )
    .reverse();
  const firstInside = weights.findIndex((weight) => weight.day + 0.5 >= start);
  const lineStart = firstInside < 0 ? weights.length - 1 : Math.max(0, firstInside - 1);
  const afterInside = weights.findIndex((weight) => weight.day + 0.5 > end);
  return weights.slice(Math.max(0, lineStart), afterInside < 0 ? weights.length : afterInside + 1);
}

function pickDots(dated: DatedItem[], filter: TimelineType | null, start: number, end: number) {
  return DOT_TYPES.flatMap((type, row) =>
    filter && filter !== type
      ? []
      : [...new Set(dated.filter((entry) => entry.item.type === type).map((entry) => entry.day))]
          .filter((day) => day + 0.5 >= start && day + 0.5 <= end)
          .map((day) => ({ type, row, day })),
  );
}

function scalesFor(range: Range, kgs: number[]) {
  const timeToX = (time: number) =>
    PLOT.left + ((time - (range.end - range.span)) / range.span) * (PLOT.right - PLOT.left);
  const min = Math.min(...kgs) - 0.1;
  const max = Math.max(...kgs) + 0.1;
  return {
    min,
    max,
    dayX: (day: number) => timeToX(day + 0.5),
    kgToY: (kg: number) => LINE.bottom - ((kg - min) / (max - min)) * (LINE.bottom - LINE.top),
  };
}

interface ChartSvgProps {
  dated: DatedItem[];
  filter: TimelineType | null;
  range: Range;
  selected: string;
  svgProps: SVGProps<SVGSVGElement>;
}

export function ChartSvg({
  dated,
  filter,
  range,
  selected,
  svgProps,
}: ChartSvgProps) {
  const m = useMessages();
  const start = range.end - range.span;
  const lineWeights = pickLineWeights(dated, start, range.end);
  const { min, max, dayX, kgToY } = scalesFor(
    range,
    lineWeights.map((weight) => weight.kg),
  );
  const dots = pickDots(dated, filter, start, range.end);
  const radius = range.span <= 45 ? 3.5 : range.span <= 120 ? 2.2 : 1.6;

  return (
    <svg
      role="img"
      aria-label={m.history.weightChart}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="w-full touch-pan-y select-none"
      {...svgProps}
    >
      <defs>
        <clipPath id="history-chart-clip">
          <rect x={PLOT.left - 4} y="0" width={PLOT.right - PLOT.left + 8} height={HEIGHT} />
        </clipPath>
      </defs>
      {lineWeights.length > 0 &&
        [0, 1, 2, 3].map((step) => {
          const kg = min + ((max - min) * step) / 3;
          return (
            <g key={step}>
              <line
                x1={PLOT.left}
                x2={PLOT.right}
                y1={kgToY(kg)}
                y2={kgToY(kg)}
                stroke="#e5e7eb"
                strokeDasharray="3 3"
              />
              <text x="0" y={kgToY(kg) + 4} fontSize="10" fill="#6b7280">
                {kg.toFixed(1)}
              </text>
            </g>
          );
        })}
      {tickDays(range).map((day, index, days) => (
        <text
          key={index}
          data-testid="chart-tick"
          x={PLOT.left + ((PLOT.right - PLOT.left) * index) / (days.length - 1)}
          y={TICK_Y}
          fontSize="10"
          fill="#6b7280"
          textAnchor={index === 0 ? 'start' : index === days.length - 1 ? 'end' : 'middle'}
        >
          {fromDayNumber(day).slice(5).replace('-', '/')}
        </text>
      ))}
      {DOT_TYPES.map((type, row) => (
        <line
          key={type}
          x1={PLOT.left}
          x2={PLOT.right}
          y1={DOT_ROW_TOP + row * DOT_ROW_GAP}
          y2={DOT_ROW_TOP + row * DOT_ROW_GAP}
          stroke="#f3f4f6"
        />
      ))}
      <g clipPath="url(#history-chart-clip)">
        <line
          x1={dayX(toDayNumber(selected))}
          x2={dayX(toDayNumber(selected))}
          y1="12"
          y2={SELECTED_LINE_BOTTOM}
          stroke="#9ca3af"
          strokeWidth="1.5"
        />
        <g data-testid="weight-line" opacity={filter && filter !== 'weight' ? 0.15 : 1}>
          <polyline
            fill="none"
            stroke={TIMELINE_TYPES.weight.color}
            strokeWidth="2"
            points={lineWeights.map((w) => `${dayX(w.day)},${kgToY(w.kg)}`).join(' ')}
          />
          {range.span <= 100 &&
            lineWeights.map((w) => (
              <circle key={w.id} cx={dayX(w.day)} cy={kgToY(w.kg)} r="2" />
            ))}
        </g>
        {dots.map((dot) => (
          <circle
            key={`${dot.type}-${dot.day}`}
            data-type={dot.type}
            data-day={fromDayNumber(dot.day)}
            cx={dayX(dot.day)}
            cy={DOT_ROW_TOP + dot.row * DOT_ROW_GAP}
            r={radius}
            fill={TIMELINE_TYPES[dot.type].color}
          />
        ))}
      </g>
    </svg>
  );
}
