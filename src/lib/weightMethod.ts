import { PostApiV1CatCareCatsCatIdWeightRecordsBodyMethod } from '@/api/generated/model';
import { isGuestMode } from '@/lib/guestMode';

export const WEIGHT_METHOD_OPTIONS = Object.values(
  PostApiV1CatCareCatsCatIdWeightRecordsBodyMethod,
) as PostApiV1CatCareCatsCatIdWeightRecordsBodyMethod[];

/** Local-storage key for remembering the user's last-picked measuring method (issue #6). */
export const WEIGHT_METHOD_STORAGE_KEY = isGuestMode
  ? 'cat-care-guest:last-weight-method'
  : 'cat-care:last-weight-method';
