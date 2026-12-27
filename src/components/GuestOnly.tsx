import { lazy, Suspense, type ComponentProps } from 'react';

const LazyBloodworkPhoto = lazy(async () => ({
  default: (await import('@/guest/guest')).GuestBloodworkPhoto,
}));

const LazyChatQuestions = lazy(async () => ({
  default: (await import('@/guest/guest')).GuestChatQuestions,
}));

const LazySampleNotice = lazy(async () => ({
  default: (await import('@/guest/guest')).GuestSampleNotice,
}));

const LazyHealthAdviceResult = lazy(async () => ({
  default: (await import('@/guest/guest')).GuestHealthAdviceResult,
}));

export function GuestHealthAdviceResult(props: ComponentProps<typeof LazyHealthAdviceResult>) {
  return (
    <Suspense>
      <LazyHealthAdviceResult {...props} />
    </Suspense>
  );
}

export function GuestChatQuestions(props: ComponentProps<typeof LazyChatQuestions>) {
  return (
    <Suspense>
      <LazyChatQuestions {...props} />
    </Suspense>
  );
}

export function GuestBloodworkPhoto() {
  return (
    <Suspense>
      <LazyBloodworkPhoto />
    </Suspense>
  );
}

export function GuestSampleNotice(props: ComponentProps<typeof LazySampleNotice>) {
  return (
    <Suspense>
      <LazySampleNotice {...props} />
    </Suspense>
  );
}
