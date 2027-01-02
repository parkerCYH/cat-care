import { useMessages } from '@/i18n/language';
import { isTextTooLong, SHORT_TEXT_MAX_LENGTH, TEXT_MAX_LENGTH } from '../../server/shared/text-limit';

export function TextLimitMessage({ text, short = false }: { text: string; short?: boolean }) {
  const { common } = useMessages();
  if (!isTextTooLong(text, short ? SHORT_TEXT_MAX_LENGTH : TEXT_MAX_LENGTH)) return null;
  return <p role="alert" className="text-sm text-red-600">{short ? common.shortTextTooLong : common.textTooLong}</p>;
}
