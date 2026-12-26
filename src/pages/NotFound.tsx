import { useMessages } from '@/i18n/language';

export function NotFound() {
  const messages = useMessages();

  return (
    <div className="flex min-h-full items-center justify-center px-6 text-center">
      <p className="text-sm text-gray-500">{messages.notFound.message}</p>
    </div>
  );
}
