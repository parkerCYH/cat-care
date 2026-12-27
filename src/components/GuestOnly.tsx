import { lazy, Suspense, type ComponentType } from 'react';

type GuestModule = typeof import('@/guest/guest');

function guestOnly<Props extends object>(pick: (guest: GuestModule) => ComponentType<Props>) {
  const LazyComponent = lazy<ComponentType<Props>>(async () => ({ default: pick(await import('@/guest/guest')) }));

  return function GuestOnly(props: Props) {
    return (
      <Suspense>
        <LazyComponent {...props} />
      </Suspense>
    );
  };
}

export const GuestBloodworkPhoto = guestOnly((guest) => guest.GuestBloodworkPhoto);
export const GuestChatQuestions = guestOnly((guest) => guest.GuestChatQuestions);
export const GuestSampleNotice = guestOnly((guest) => guest.GuestSampleNotice);
export const GuestHealthAdviceResult = guestOnly((guest) => guest.GuestHealthAdviceResult);
