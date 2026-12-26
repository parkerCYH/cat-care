import { Link } from "react-router-dom";
import type { GetApiV1CatCareCatsCatIdTimeline200ItemsItem as TimelineItem } from "@/api/generated/model";
import { formatTime } from "@/lib/date";
import { formatSite, formatVolume } from "@/lib/fluidInjection";
import { formatStoolType } from "@/lib/stoolType";
import { TIMELINE_TYPES } from "@/lib/timeline";
import { formatVomitType } from "@/lib/vomit";
import { getMessages, useMessages } from "@/i18n/language";
import { formatKg } from "@/pages/weight/weightShared";

function summarize(item: TimelineItem): string {
  switch (item.type) {
    case "bowel":
      return formatStoolType(item.stoolType);
    case "vomit":
      return formatVomitType(item.vomitType, item.vomitTypeOther);
    case "fluid":
      return `${formatSite(item.site, item.siteOther)} · ${formatVolume(item.volumeMl)}`;
    case "weight":
      return [
        formatKg(item.weightGrams),
        item.method && getMessages().weight.methodShort[item.method],
      ]
        .filter(Boolean)
        .join(" · ");
    case "bloodwork":
      return item.status === "draft"
        ? getMessages().blood.photoResult
        : getMessages().blood.record;
  }
}

export function TimelineRow({ item }: { item: TimelineItem }) {
  const m = useMessages();
  return (
    <Link
      to={`${TIMELINE_TYPES[item.type].path}/${item.id}`}
      className="flex min-h-12 items-center gap-2 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2"
    >
      <span role="img" aria-label={TIMELINE_TYPES[item.type].label}>
        {TIMELINE_TYPES[item.type].icon}
      </span>
      <span className="text-sm tabular-nums text-gray-500">
        {formatTime(item.occurredAt)}
      </span>
      <span
        className={`min-w-0 flex-1 truncate text-sm ${
          item.type === "bowel" && item.isAbnormal
            ? "font-semibold text-red-600"
            : "text-gray-900"
        }`}
      >
        {summarize(item)}
      </span>
      {item.type === "bloodwork" && item.status === "draft" && (
        <span className="shrink-0 rounded-md bg-amber-100 px-1.5 text-xs text-amber-800">
          {m.blood.pending}
        </span>
      )}
    </Link>
  );
}
