import { useQuery } from '@tanstack/react-query';

export type VisitRecord = {
  id: string;
  catId: string;
  visitDate: string;
  hospital: string | null;
  reason: string | null;
  vetAdvice: string | null;
  medication: string | null;
  nextVisitDate: string | null;
  recordedBy: string;
  createdAt: string;
};

export type VisitTimelineItem = {
  type: 'visit';
  id: string;
  occurredAt: string;
  hospital: string | null;
  reason: string | null;
};

export function useVisitRecords(catId: string | undefined) {
  return useQuery({
    queryKey: ['visit-records', catId],
    enabled: !!catId,
    queryFn: async () => {
      const response = await fetch(`/api/v1/cat-care/cats/${catId}/visit-records`);
      if (!response.ok) throw new Error(String(response.status));
      return (await response.json()) as VisitRecord[];
    },
  });
}
