import { Link } from 'react-router-dom';
import { useGetApiV1CatCareCatsCatIdVisitRecords } from '@/api/generated/cat-care/cat-care';
import { useMessages } from '@/i18n/language';
import { toTaipeiDateParam } from '@/lib/date';

export function VisitCard({ catId }: { catId: string }) {
  const m = useMessages();
  const { data } = useGetApiV1CatCareCatsCatIdVisitRecords(catId);
  const last = data?.[0];
  const today = toTaipeiDateParam(new Date().toISOString());
  const upcoming = last?.nextVisitDate && last.nextVisitDate >= today ? last.nextVisitDate : null;

  return (
    <div className="flex items-center gap-3 rounded-xl border border-pink-200 bg-pink-50 px-3 py-3">
      <Link to={last ? `/visit/${last.id}` : '/visit/new'} className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-gray-900">🏥 {m.visit.cardTitle}</p>
        <p className="text-xs text-gray-600">
          {last && `${m.visit.lastVisit} ${last.visitDate}`}
          {data && !last && m.visit.noVisit}
        </p>
        {upcoming && (
          <p className="text-xs text-gray-600">
            {m.visit.nextVisit} {upcoming}
          </p>
        )}
      </Link>
      <Link to="/visit/new" className="shrink-0 rounded-full bg-gray-900 px-4 py-2 text-sm font-semibold text-white">
        {m.visit.addButton}
      </Link>
    </div>
  );
}
