import { lazy, Suspense, type ComponentProps } from 'react';

const LazyBloodworkPhoto = lazy(async () => ({
  default: (await import('@/guest/guest')).GuestBloodworkPhoto,
}));

const LazySampleNotice = lazy(async () => ({
  default: (await import('@/guest/guest')).GuestSampleNotice,
}));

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
