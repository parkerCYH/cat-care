import { z } from 'zod';
import type { BloodFieldKey } from '@/i18n/messages/blood';
import { BLOODWORK_FIELDS } from '@/lib/bloodwork';

const optionalNumberInput = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.coerce.number({ invalid_type_error: 'enterNumber' }).nullish(),
);

export const bloodworkValuesSchema = z.object(
  Object.fromEntries(BLOODWORK_FIELDS.map((field) => [field.key, optionalNumberInput])) as Record<
    BloodFieldKey,
    typeof optionalNumberInput
  >,
);

export type BloodworkValues = z.infer<typeof bloodworkValuesSchema>;
