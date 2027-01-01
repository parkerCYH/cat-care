import { useMessages } from '@/i18n/language';
import { isTextTooLong } from '../../server/shared/text-limit';

export function TextLimitMessage({ text }: { text: string }) {
  const { common } = useMessages();
  if (!isTextTooLong(text)) return null;
  return <p role="alert" className="text-sm text-red-600">{common.textTooLong}</p>;
}
