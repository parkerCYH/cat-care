import { Link, useLocation, useNavigate } from 'react-router-dom';
import { usePostApiV1CatCareCatsCatIdBloodworkRecordsHealthAdvice } from '@/api/generated/cat-care/cat-care';
import { HealthAdviceCard } from '@/components/HealthAdviceCard';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useMountEffect } from '@/hooks/useMountEffect';

interface HealthAdviceNavigationState {
  bloodworkRecordIds?: string[];
}

/**
 * `/bloodwork/health-advice` — 票 23：觸發票 22 的同步 endpoint 並顯示結構化建議。
 * 選取哪些驗血紀錄由呼叫端（`BloodworkTable` 多選、`BloodworkDetail` 單筆）透過
 * `navigate(..., { state })` 帶進來,不用路由參數或另存暫存狀態——這是一次性的觸發動作,
 * 沒有需要保留給重新整理後還原的理由(比照本頁沒有 URL 就無法重觸發的設計)。

 */
export function BloodworkHealthAdvice() {
  const location = useLocation();
  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const bloodworkRecordIds = (location.state as HealthAdviceNavigationState | null)?.bloodworkRecordIds ?? [];

  if (bloodworkRecordIds.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <p className="text-sm text-gray-500">沒有選取任何驗血紀錄</p>
        <Link to="/bloodwork/table" className="text-sm font-medium text-gray-900 underline">
          回驗血歷史選取
        </Link>
      </div>
    );
  }

  if (isCatLoading || !catId) {
    return <HealthAdviceLoading />;
  }

  return <HealthAdviceRunner catId={catId} bloodworkRecordIds={bloodworkRecordIds} />;
}

function HealthAdviceLoading() {
  return (
    <div className="mt-4 flex flex-col items-center gap-4 rounded-xl bg-[#FAECE7] px-6 py-10 text-center">
      <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-full bg-[#F0997B] text-3xl">
        🩺
      </div>
      <p className="text-sm font-medium text-[#D85A30]">AI 正在分析驗血數據,請稍候…</p>
    </div>
  );
}

function HealthAdviceRunner({ catId, bloodworkRecordIds }: { catId: string; bloodworkRecordIds: string[] }) {
  const navigate = useNavigate();
  const mutation = usePostApiV1CatCareCatsCatIdBloodworkRecordsHealthAdvice();

  useMountEffect(() => {
    mutation.mutate({ catId, data: { bloodworkRecordIds } });
  });

  function retry() {
    mutation.mutate({ catId, data: { bloodworkRecordIds } });
  }

  if (mutation.isPending || mutation.isIdle) {
    return <HealthAdviceLoading />;
  }

  if (mutation.isError) {
    return (
      <div className="mt-4 flex flex-col items-center gap-4 rounded-xl bg-red-50 px-6 py-10 text-center">
        <p className="text-sm font-medium text-red-600">取得建議失敗,請重試</p>
        <RetryButton onRetry={retry} isPending={mutation.isPending} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-gray-900">AI 健康建議</h1>
        <button type="button" onClick={() => navigate(-1)} className="text-sm font-medium text-gray-500">
          關閉
        </button>
      </div>
      <HealthAdviceCard advice={mutation.data.advice} createdAt={mutation.data.createdAt} />
    </div>
  );
}
