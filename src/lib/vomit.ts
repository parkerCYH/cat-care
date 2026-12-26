import { getMessages } from '@/i18n/language';
import { PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType } from '@/api/generated/model';

export const VOMIT_TYPE_OPTIONS = Object.values(
  PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType,
) as PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType[];

export function formatVomitType(
  vomitType: PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType,
  vomitTypeOther?: string | null,
): string {
  const { types } = getMessages().vomit;
  if (vomitType === 'other') return vomitTypeOther || types.other;
  return types[vomitType];
}
