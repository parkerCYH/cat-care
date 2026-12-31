import { useMessages } from '@/i18n/language';
import { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  getApiV1CatCareCatsCatIdBloodworkJobsJobId,
  useGetApiV1CatCareCatsCatIdBloodworkJobsJobId,
  usePostApiV1CatCareCatsCatIdBloodworkRecordsRecognize,
} from '@/api/generated/cat-care/cat-care';
import { useCurrentCat } from '@/hooks/useCurrentCat';

const POLL_INTERVAL_MS = 2000;
const RECOGNITION_TIMEOUT_MS = 90_000;
const STATUS_REQUEST_TIMEOUT_MS = 10_000;

type Phase = 'entry' | 'processing' | 'failed' | 'limited';

export function BloodworkPhoto() {
  const m = useMessages();
  const navigate = useNavigate();
  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>('entry');
  const [job, setJob] = useState<{
    catId: string;
    jobId: string;
    deadline: number;
  } | null>(null);

  const recognizeMutation = usePostApiV1CatCareCatsCatIdBloodworkRecordsRecognize({
    mutation: {
      onSuccess: ({ jobId }, variables) => {
        setJob({
          catId: variables.catId,
          jobId,
          deadline: Date.now() + RECOGNITION_TIMEOUT_MS,
        });
      },
      onError: (error) => setPhase(error.response?.status === 429 ? 'limited' : 'failed'),
    },
  });

  const jobQuery = useGetApiV1CatCareCatsCatIdBloodworkJobsJobId(job?.catId ?? '', job?.jobId ?? '', {
    query: {
      enabled: !!job,
      networkMode: 'always',
      retry: 1,
      queryFn: () =>
        getApiV1CatCareCatsCatIdBloodworkJobsJobId(
          job?.catId ?? '',
          job?.jobId ?? '',
          AbortSignal.timeout(STATUS_REQUEST_TIMEOUT_MS),
        ),
      refetchInterval: ({ state }) => {
        const isFinished = !!state.data && state.data.status !== 'processing';
        const isPastDeadline = !!job && Math.max(state.dataUpdatedAt, state.errorUpdatedAt) >= job.deadline;
        return isFinished || isPastDeadline ? false : POLL_INTERVAL_MS;
      },
    },
  });
  const jobResult = jobQuery.data;
  const isTimedOut = !!job && Math.max(jobQuery.dataUpdatedAt, jobQuery.errorUpdatedAt) >= job.deadline;
  const displayPhase: Phase = jobResult?.status === 'failed' || isTimedOut ? 'failed' : phase;

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !catId) return;

    setPhase('processing');
    recognizeMutation.mutate({ catId, data: { photo: file } });
  }

  if (jobResult?.status === 'success') {
    const target = jobResult.bloodworkRecordId ? `/bloodwork/${jobResult.bloodworkRecordId}` : '/bloodwork/table';
    return <Navigate to={target} replace />;
  }

  if (isCatLoading || !catId) {
    return <div className="px-4 py-6 text-sm text-gray-500">{m.common.loading}</div>;
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-6">
      <h1 className="text-lg font-semibold text-gray-900">{m.blood.photoTitle}</h1>

      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />

      {displayPhase === 'entry' && (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-[160px] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 px-5 py-8 text-gray-700"
        >
          <span className="text-3xl">📷</span>
          <span className="text-base font-semibold">{m.blood.pickPhoto}</span>
        </button>
      )}

      {displayPhase === 'processing' && (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-xl bg-[#FAECE7] px-6 py-10 text-center">
          <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-full bg-[#F0997B] text-3xl">
            🩸
          </div>
          <p className="text-sm font-medium text-[#D85A30]">{m.blood.recognizing}</p>
          <p className="text-xs text-[#D85A30]">{m.blood.recognizingHint}</p>
        </div>
      )}

      {displayPhase === 'limited' && (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-xl bg-red-50 px-6 py-10 text-center">
          <p className="text-sm font-medium text-red-600">{m.common.aiDailyLimit}</p>
          <button
            type="button"
            onClick={() => navigate('/bloodwork/new')}
            className="rounded-full bg-gray-900 px-4 py-2 text-sm font-semibold text-white"
          >
            {m.blood.goManual}
          </button>
        </div>
      )}

      {displayPhase === 'failed' && (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-xl bg-red-50 px-6 py-10 text-center">
          <p className="text-sm font-medium text-red-600">{m.blood.recognizeFailed}</p>
          <button
            type="button"
            onClick={() => navigate('/bloodwork/new')}
            className="rounded-full bg-gray-900 px-4 py-2 text-sm font-semibold text-white"
          >
            {m.blood.goManual}
          </button>
        </div>
      )}
    </div>
  );
}
