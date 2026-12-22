import { useCallback, useRef, useState, type PointerEvent } from 'react';
import { fromDayNumber, toDayNumber } from '@/lib/date';
import { PLOT, ratioAt, timeAt, viewX, type Range } from './chartScale';
import { useHistoryParams } from './useHistoryParams';

const MIN_SPAN = 7;
const MAX_SPAN = 365;
const DEFAULT_SPAN = 30;
const WHEEL_COMMIT_MS = 200;
const EPOCH_DAY = 0;

interface Gesture {
  x: number;
  distance: number;
  anchor: number;
  range: Range;
  isPinch: boolean;
  hasMoved: boolean;
}

const clampSpan = (span: number) => Math.min(MAX_SPAN, Math.max(MIN_SPAN, span));

function clampRange({ span, end }: Range, earliest: number, tomorrow: number): Range {
  const bounded = clampSpan(span);
  return { span: bounded, end: Math.min(tomorrow, Math.max(earliest + bounded, end)) };
}

function windowEndFor({ span, end }: Range, tomorrow: number) {
  return Math.min(tomorrow, Math.ceil(end + (MAX_SPAN - span) / 2));
}

export function useChartRange(today: string) {
  const { searchParams, updateParams } = useHistoryParams();
  const tomorrow = toDayNumber(today) + 1;

  const [range, setRange] = useState<Range>(() =>
    clampRange(
      {
        span: Number(searchParams.get('span')) || DEFAULT_SPAN,
        end: Number(searchParams.get('end')) || tomorrow,
      },
      EPOCH_DAY,
      tomorrow,
    ),
  );
  const rangeRef = useRef(range);
  const [windowEnd, setWindowEnd] = useState(() => windowEndFor(range, tomorrow));
  const latestRef = useRef({ earliest: EPOCH_DAY, commit: () => {} });

  const show = useCallback(
    (next: Range) => {
      rangeRef.current = clampRange(next, latestRef.current.earliest, tomorrow);
      setRange(rangeRef.current);
    },
    [tomorrow],
  );

  function commit() {
    const { span, end } = rangeRef.current;
    if (Math.floor(end - span) < windowEnd - MAX_SPAN || Math.ceil(end) > windowEnd) {
      setWindowEnd(windowEndFor(rangeRef.current, tomorrow));
    }
    updateParams({
      span: String(Math.round(span * 100) / 100),
      end: String(Math.round(end * 100) / 100),
    });
  }

  const zoom = useCallback(
    (span: number, anchor: number, anchorRatio: number) => {
      const bounded = clampSpan(span);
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
        timer = window.setTimeout(() => latestRef.current.commit(), WHEEL_COMMIT_MS);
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
      commit();
    }
  }

  return {
    range,
    period: {
      from: fromDayNumber(windowEnd - MAX_SPAN),
      to: fromDayNumber(windowEnd - 1),
    },
    syncRef: (earliest: number) => () => {
      latestRef.current = { earliest: Math.max(EPOCH_DAY, earliest), commit };
    },
    showSpan: (span: number) => {
      show({ span, end: rangeRef.current.end });
      commit();
    },
    svgProps: {
      ref: wheelRef,
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerRelease,
      onPointerCancel: onPointerRelease,
    },
  };
}
