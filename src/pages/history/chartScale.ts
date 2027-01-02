import type { TimelineType } from '@/lib/timeline';

export const DOT_TYPES: TimelineType[] = ['bowel', 'feeding', 'vomit', 'fluid', 'visit', 'bloodwork'];
export const WIDTH = 358;
export const PLOT = { left: 34, right: 350 };

export interface Range {
  span: number;
  end: number;
}

export function tickDays({ span, end }: Range) {
  const start = end - span;
  return [
    Math.floor(start),
    Math.floor(start + span / 3),
    Math.floor(start + (span * 2) / 3),
    Math.ceil(end) - 1,
  ] as const;
}

export const ratioAt = (x: number) => (x - PLOT.left) / (PLOT.right - PLOT.left);
export const timeAt = (range: Range, ratio: number) => range.end - (1 - ratio) * range.span;

export function viewX(element: Element, clientX: number) {
  const box = element.getBoundingClientRect();
  return ((clientX - box.left) / box.width) * WIDTH;
}
