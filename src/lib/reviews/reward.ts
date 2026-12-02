// Review reward (brief §12): every 3 published reviews = 1 year of Premium,
// realised as premium_grants (reason review_reward), extending the last one.

export const REVIEWS_PER_REWARD = 3
export const REWARD_DAYS = 365

export function rewardProgress(published: number): { done: number; needed: number; earned: number } {
  return { done: published % REVIEWS_PER_REWARD, needed: REVIEWS_PER_REWARD, earned: Math.floor(published / REVIEWS_PER_REWARD) }
}

export function grantsDue(published: number, existingRewardGrants: number): number {
  return Math.max(0, Math.floor(published / REVIEWS_PER_REWARD) - existingRewardGrants)
}

/** New grant period: starts now or when the latest grant ends, whichever is later. */
export function nextGrantPeriod(now: Date, latestEnd: Date | null): { from: Date; until: Date } {
  const from = latestEnd && latestEnd > now ? latestEnd : now
  return { from, until: new Date(from.getTime() + REWARD_DAYS * 86_400_000) }
}
