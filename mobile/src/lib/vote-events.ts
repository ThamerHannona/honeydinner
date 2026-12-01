import type { VoteSession } from '@/lib/types';

export type VoteEvent =
  | { type: 'request'; from: string }
  | { type: 'picked'; by: string; recipeId: string };

/**
 * What changed about the shared dinner vote, from this phone's point of view.
 * `request`: someone else just asked me to vote. `picked`: someone else just voted on my request.
 * Pure so it can be unit-tested; household sync calls it with the vote before and after a sync.
 */
export function voteEvent(prev: VoteSession | null, next: VoteSession | null, myMemberId: string): VoteEvent | null {
  if (!next) return null;
  if (next.status === 'pending') {
    const isNew = !prev || prev.sentAt !== next.sentAt;
    if (isNew && next.fromMemberId && next.fromMemberId !== myMemberId) return { type: 'request', from: next.fromName || 'Your partner' };
    return null;
  }
  if (next.status === 'picked' && next.pickedId) {
    const wasOpen = !!prev && prev.sentAt === next.sentAt && prev.status === 'pending';
    const byOther = !!next.pickedBy && next.pickedBy !== myMemberId;
    const mine = !next.fromMemberId || next.fromMemberId === myMemberId;
    if (wasOpen && byOther && mine) return { type: 'picked', by: next.pickedByName || 'Your partner', recipeId: next.pickedId };
  }
  return null;
}

/** A partner's vote request I haven't answered yet. */
export function pendingRequestForMe(vote: VoteSession | null, myMemberId: string | null | undefined): boolean {
  return !!vote && vote.status === 'pending' && !!myMemberId && !!vote.fromMemberId && vote.fromMemberId !== myMemberId;
}
