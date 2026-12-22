import { PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType } from '@/api/generated/model';

export const VOMIT_TYPE_LABELS: Record<PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType, string> = {
  hairball: '毛球',
  food: '未消化食物',
  liquid: '透明液體或泡沫',
  bile: '黃色膽汁',
  bloody: '帶血',
  other: '其他',
};

export const VOMIT_TYPE_OPTIONS = Object.values(
  PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType,
) as PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType[];

export function formatVomitType(
  vomitType: PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType,
  vomitTypeOther?: string | null,
): string {
  if (vomitType === 'other') return vomitTypeOther || VOMIT_TYPE_LABELS.other;
  return VOMIT_TYPE_LABELS[vomitType];
}
