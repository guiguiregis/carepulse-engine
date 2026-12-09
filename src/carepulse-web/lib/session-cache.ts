export function clinicCacheKey(clinicId: string | null | undefined) {
  return clinicId ?? "signed-out";
}

export function shouldClearClinicCache(previousKey: string, nextKey: string) {
  return previousKey !== nextKey;
}
