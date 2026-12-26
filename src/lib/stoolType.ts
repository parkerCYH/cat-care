import { getMessages } from '@/i18n/language';
import { PostApiV1CatCareCatsCatIdBowelMovementsBodyStoolType } from '@/api/generated/model';
import type { GetApiV1CatCareCatsCatIdBowelMovements200ItemStoolType } from '@/api/generated/model';

export const STOOL_TYPE_OPTIONS = Object.values(
  PostApiV1CatCareCatsCatIdBowelMovementsBodyStoolType,
) as PostApiV1CatCareCatsCatIdBowelMovementsBodyStoolType[];

export function formatStoolType(
  stoolType: GetApiV1CatCareCatsCatIdBowelMovements200ItemStoolType | undefined,
): string {
  const { noShape, types } = getMessages().bowel;
  if (!stoolType) return noShape;
  return types[stoolType] ?? stoolType;
}
