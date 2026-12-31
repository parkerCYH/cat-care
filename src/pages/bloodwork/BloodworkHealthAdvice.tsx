import { useMessages } from '@/i18n/language';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { usePostApiV1CatCareCatsCatIdBloodworkRecordsHealthAdvice } from '@/api/generated/cat-care/cat-care';
import { GuestHealthAdviceResult } from '@/components/GuestOnly';
import { HealthAdviceCard } from '@/components/HealthAdviceCard';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useMountEffect } from '@/hooks/useMountEffect';
import { isGuestMode } from '@/lib/guestMode';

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
  const m = useMessages();
  const location = useLocation();
  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const bloodworkRecordIds = (location.state as HealthAdviceNavigationState | null)?.bloodworkRecordIds ?? [];

  if (bloodworkRecordIds.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <p className="text-sm text-gray-500">{m.blood.noneSelected}</p>
        <Link to="/bloodwork/table" className="text-sm font-medium text-gray-900 underline">
          {m.blood.backToSelect}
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
  const m = useMessages();
  return (
    <div className="px-4 py-6">
      <div className="mt-4 flex flex-col items-center gap-4 rounded-xl bg-[#FAECE7] px-6 py-10 text-center">
        <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-full bg-[#F0997B] text-3xl">
          🩺
        </div>
        <p className="text-sm font-medium text-[#D85A30]">{m.blood.analyzing}</p>
      </div>
    </div>
  );
}

function HealthAdviceShell({ children }: { children: ReactNode }) {
  const m = useMessages();
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-gray-900">{m.blood.advice}</h1>
        <button type="button" onClick={() => navigate(-1)} className="text-sm font-medium text-gray-500">
          {m.blood.close}
        </button>
      </div>
      {children}
    </div>
  );
}

function HealthAdviceRunner({ catId, bloodworkRecordIds }: { catId: string; bloodworkRecordIds: string[] }) {
  const m = useMessages();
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

  if (mutation.error?.response?.status === 429) {
    return (
      <HealthAdviceShell>
        <p className="rounded-xl bg-red-50 px-6 py-10 text-center text-sm font-medium text-red-600">{m.common.aiDailyLimit}</p>
      </HealthAdviceShell>
    );
  }

  if (mutation.isError) {
    return (
      <HealthAdviceShell>
        <div className="flex flex-col items-center gap-4 rounded-xl bg-red-50 px-6 py-10 text-center">
          <p className="text-sm font-medium text-red-600">{m.blood.adviceFailed}</p>
          <RetryButton onRetry={retry} isPending={mutation.isPending} />
        </div>
      </HealthAdviceShell>
    );
  }

  return (
    <HealthAdviceShell>
      {isGuestMode ? (
        <GuestHealthAdviceResult createdAt={mutation.data.createdAt} />
      ) : (
        <HealthAdviceCard advice={mutation.data.advice} createdAt={mutation.data.createdAt} />
      )}
    </HealthAdviceShell>
  );
}
