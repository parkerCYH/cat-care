export const TEXT_MAX_LENGTH = 2000;

export const SHORT_TEXT_MAX_LENGTH = 100;

export function isTextTooLong(text: string, maxLength = TEXT_MAX_LENGTH) {
  return text.length > maxLength;
}
