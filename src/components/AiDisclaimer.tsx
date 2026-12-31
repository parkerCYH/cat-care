import { useMessages } from "@/i18n/language";

export function AiDisclaimer() {
  const m = useMessages();

  return <p className="text-xs text-gray-500">{m.common.aiDisclaimer}</p>;
}
