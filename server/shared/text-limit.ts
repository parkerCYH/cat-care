export const TEXT_MAX_LENGTH = 2000;

export function isTextTooLong(text: string) {
  return text.length > TEXT_MAX_LENGTH;
}
