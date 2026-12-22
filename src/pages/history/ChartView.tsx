import { useCallback, useRef, useState, type PointerEvent } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useGetApiV1CatCareCatsCatIdTimeline } from '@/api/generated/cat-care/cat-care';
import { fromDayNumber, toDayNumber, toTaipeiDateParam } from '@/lib/date';
import { TIMELINE_TYPES, type TimelineType } from '@/lib/timeline';
import { DayRecords } from './DayRecords';
import { Legend } from './Legend';
import { useHistoryParams } from './useHistoryParams';

const DOT_TYPES: TimelineType[] = ['bowel', 'vomit', 'fluid', 'bloodwork'];
const RANGES = [
  { span: 30, label: '1 個月' },
  { span: 90, label: '3 個月' },
  { span: 365, label: '1 年' },
];
const MIN_SPAN = 7;
const MAX_SPAN = 365;
const WIDTH = 358;
const PLOT = { left: 34, right: 350 };
const LINE = { top: 20, bottom: 200 };
const DOT_ROW_TOP = 222;
const DOT_ROW_GAP = 18;
const WHEEL_COMMIT_MS = 200;

interface Range {
  span: number;
  end: number;
}

interface Gesture {
  x: number;
  distance: number;
  anchor: number;
  range: Range;
  isPinch: boolean;
  hasMoved: boolean;
}

const ratioAt = (x: number) => (x - PLOT.left) / (PLOT.right - PLOT.left);
const timeAt = (range: Range, ratio: number) => range.end - (1 - ratio) * range.span;

function viewX(element: Element, clientX: number) {
  const box = element.getBoundingClientRect();
  return ((clientX - box.left) / box.width) * WIDTH;
}

function windowEndFor({ span, end }: Range, tomorrow: number) {
  return Math.min(tomorrow, Math.ceil(end + (MAX_SPAN - span) / 2));
}

export function ChartView({ catId, filter }: { catId: string; filter: TimelineType | null }) {
  const { searchParams, updateParams } = useHistoryParams();
  const today = toTaipeiDateParam(new Date().toISOString());
  const tomorrow = toDayNumber(today) + 1;
  const selected = searchParams.get('day') ?? today;

  const [range, setRange] = useState<Range>(() => ({
    span: Number(searchParams.get('span')) || RANGES[0]!.span,
    end: Number(searchParams.get('end')) || tomorrow,
  }));
  const rangeRef = useRef(range);

  const [windowEnd, setWindowEnd] = useState(() => windowEndFor(range, tomorrow));
  const { data, isError, isFetching, refetch } = useGetApiV1CatCareCatsCatIdTimeline(
    catId,
    { from: fromDayNumber(windowEnd - MAX_SPAN), to: fromDayNumber(windowEnd - 1) },
    { query: { placeholderData: keepPreviousData } },
  );
  const items = data?.items ?? [];
  const dated = items.map((item) => ({
    item,
    day: toDayNumber(toTaipeiDateParam(item.occurredAt)),
  }));
  const earliestRef = useRef(-Infinity);
  earliestRef.current =
    data && data.previousDate === null
      ? Math.min(tomorrow, ...dated.map((entry) => entry.day))
      : -Infinity;

  const show = useCallback(
    (next: Range) => {
      const span = Math.min(MAX_SPAN, Math.max(MIN_SPAN, next.span));
      const end = Math.min(tomorrow, Math.max(earliestRef.current + span, next.end));
      rangeRef.current = { span, end };
      setRange(rangeRef.current);
    },
    [tomorrow],
  );

  const commitRef = useRef(() => {});
  commitRef.current = () => {
    const { span, end } = rangeRef.current;
    if (Math.floor(end - span) < windowEnd - MAX_SPAN || Math.ceil(end) > windowEnd) {
      setWindowEnd(windowEndFor(rangeRef.current, tomorrow));
    }
    updateParams({
      span: String(Math.round(rangeRef.current.span * 100) / 100),
      end: String(Math.round(rangeRef.current.end * 100) / 100),
    });
  };

  const zoom = useCallback(
    (span: number, anchor: number, anchorRatio: number) => {
      const bounded = Math.min(MAX_SPAN, Math.max(MIN_SPAN, span));
      show({ span: bounded, end: anchor + (1 - anchorRatio) * bounded });
    },
    [show],
  );

  const wheelRef = useCallback(
    (svg: SVGSVGElement | null) => {
      if (!svg) return;
      let timer = 0;
      const onWheel = (event: WheelEvent) => {
        event.preventDefault();
        const ratio = ratioAt(viewX(svg, event.clientX));
        const current = rangeRef.current;
        zoom(current.span * Math.exp(event.deltaY * 0.002), timeAt(current, ratio), ratio);
        window.clearTimeout(timer);
        timer = window.setTimeout(() => commitRef.current(), WHEEL_COMMIT_MS);
      };
      svg.addEventListener('wheel', onWheel, { passive: false });
      return () => {
        window.clearTimeout(timer);
        svg.removeEventListener('wheel', onWheel);
      };
    },
    [zoom],
  );

  const pointers = useRef(new Map<number, number>());
  const gesture = useRef<Gesture | null>(null);

  function beginGesture() {
    const [first, second] = [...pointers.current.values()];
    if (first === undefined) return;
    const x = second === undefined ? first : (first + second) / 2;
    gesture.current = {
      x,
      distance: second === undefined ? 1 : Math.max(1, Math.abs(first - second)),
      anchor: timeAt(rangeRef.current, ratioAt(x)),
      range: rangeRef.current,
      isPinch: second !== undefined,
      hasMoved: second !== undefined || (gesture.current?.hasMoved ?? false),
    };
  }

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    if (pointers.current.size === 0) gesture.current = null;
    pointers.current.set(event.pointerId, viewX(event.currentTarget, event.clientX));
    beginGesture();
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const start = gesture.current;
    if (!start || !pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, viewX(event.currentTarget, event.clientX));
    const [first, second] = [...pointers.current.values()];
    if (start.isPinch && second !== undefined) {
      const distance = Math.max(1, Math.abs(first! - second));
      zoom(
        (start.range.span * start.distance) / distance,
        start.anchor,
        ratioAt((first! + second) / 2),
      );
    } else if (!start.isPinch) {
      const dx = first! - start.x;
      if (Math.abs(dx) > 6) start.hasMoved = true;
      if (start.hasMoved) {
        const shift = (dx / (PLOT.right - PLOT.left)) * start.range.span;
        show({ span: start.range.span, end: start.range.end - shift });
      }
    }
  }

  function onPointerRelease(event: PointerEvent<SVGSVGElement>) {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size > 0) {
      beginGesture();
      return;
    }
    if (event.type === 'pointerup' && gesture.current && !gesture.current.hasMoved) {
      const ratio = ratioAt(viewX(event.currentTarget, event.clientX));
      const time = timeAt(rangeRef.current, Math.min(0.999, Math.max(0, ratio)));
      updateParams({ day: fromDayNumber(Math.floor(time)) });
    } else {
      commitRef.current();
    }
  }

  const start = range.end - range.span;
  const timeToX = (time: number) =>
    PLOT.left + ((time - start) / range.span) * (PLOT.right - PLOT.left);
  const dayX = (day: number) => timeToX(day + 0.5);
  const isInRange = (day: number) => day + 0.5 >= start && day + 0.5 <= range.end;

  const weights = dated
    .flatMap(({ item, day }) =>
      item.type === 'weight' ? [{ id: item.id, day, kg: item.weightGrams / 1000 }] : [],
    )
    .reverse();
  const firstInside = weights.findIndex((weight) => weight.day + 0.5 >= start);
  const lineStart = firstInside < 0 ? weights.length - 1 : Math.max(0, firstInside - 1);
  const afterInside = weights.findIndex((weight) => weight.day + 0.5 > range.end);
  const lineWeights = weights.slice(
    Math.max(0, lineStart),
    afterInside < 0 ? weights.length : afterInside + 1,
  );
  const min = Math.min(...lineWeights.map((weight) => weight.kg)) - 0.1;
  const max = Math.max(...lineWeights.map((weight) => weight.kg)) + 0.1;
  const kgToY = (kg: number) =>
    LINE.bottom - ((kg - min) / (max - min)) * (LINE.bottom - LINE.top);

  const dots = DOT_TYPES.flatMap((type, row) =>
    filter && filter !== type
      ? []
      : [...new Set(dated.filter((entry) => entry.item.type === type).map((entry) => entry.day))]
          .filter(isInRange)
          .map((day) => ({ type, row, day })),
  );
  const radius = range.span <= 45 ? 3.5 : range.span <= 120 ? 2.2 : 1.6;
  const fromLabel = fromDayNumber(Math.floor(start));
  const toLabel = fromDayNumber(Math.ceil(range.end) - 1);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1">
        {RANGES.map((option) => (
          <button
            key={option.span}
            type="button"
            aria-pressed={Math.round(range.span) === option.span}
            onClick={() => {
              show({ span: option.span, end: rangeRef.current.end });
              commitRef.current();
            }}
            className="min-h-9 flex-1 rounded-full border border-gray-200 text-[13px] aria-pressed:border-gray-900 aria-pressed:bg-gray-900 aria-pressed:text-white"
          >
            {option.label}
          </button>
        ))}
      </div>

      <p data-testid="chart-range" className="text-center text-xs tabular-nums text-gray-500">
        {fromLabel} 至 {toLabel}
      </p>

      <svg
        ref={wheelRef}
        role="img"
        aria-label="體重線圖"
        viewBox={`0 0 ${WIDTH} 300`}
        className="w-full touch-pan-y select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerRelease}
        onPointerCancel={onPointerRelease}
      >
        <defs>
          <clipPath id="history-chart-clip">
            <rect x={PLOT.left - 4} y="0" width={PLOT.right - PLOT.left + 8} height="300" />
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
        <text x={PLOT.left} y="298" fontSize="10" fill="#6b7280">
          {fromLabel.slice(5).replace('-', '/')}
        </text>
        <text x={PLOT.right} y="298" fontSize="10" fill="#6b7280" textAnchor="end">
          {toLabel.slice(5).replace('-', '/')}
        </text>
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
            y2="286"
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

      <Legend types={['weight', ...DOT_TYPES]} />

      <DayRecords
        day={selected}
        items={items.filter((item) => !filter || item.type === filter)}
        isError={isError}
        isFetching={isFetching}
        onRetry={() => void refetch()}
      />
    </div>
  );
}
