import { TIMELINE_TYPES, type TimelineType } from '@/lib/timeline';

export function Legend({ types }: { types: TimelineType[] }) {
  return (
    <ul aria-label="圖例" className="flex flex-wrap gap-3 text-xs text-gray-600">
      {types.map((type) => (
        <li key={type} className="flex items-center gap-1">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: TIMELINE_TYPES[type].color }}
          />
          {TIMELINE_TYPES[type].label}
        </li>
      ))}
    </ul>
  );
}
