import { createElement, lazy, Suspense, type ComponentProps, type FunctionComponent, type ReactNode } from 'react';

type GuestModule = typeof import('@/guest/guest');

type GuestComponentName = {
  [Name in keyof GuestModule]: GuestModule[Name] extends (props: never) => ReactNode ? Name : never;
}[keyof GuestModule];

type GuestProps<Name extends GuestComponentName> = ComponentProps<GuestModule[Name]> & object;

type GuestComponents = {
  [Name in GuestComponentName]: FunctionComponent<GuestProps<Name>>;
};

function guestOnly<Name extends GuestComponentName>(name: Name) {
  type Props = GuestProps<Name>;

  const LazyComponent = lazy(async () => {
    const components: GuestComponents = await import('@/guest/guest');
    const Component = components[name];
    return { default: ({ forwarded }: { forwarded: Props }) => createElement(Component, forwarded) };
  });

  return function GuestOnly(props: Props) {
    return (
      <Suspense>
        <LazyComponent forwarded={props} />
      </Suspense>
    );
  };
}

export const GuestBloodworkPhoto = guestOnly('GuestBloodworkPhoto');
export const GuestChatQuestions = guestOnly('GuestChatQuestions');
export const GuestSampleNotice = guestOnly('GuestSampleNotice');
export const GuestHealthAdviceResult = guestOnly('GuestHealthAdviceResult');
