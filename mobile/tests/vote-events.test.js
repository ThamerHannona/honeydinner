import { describe, expect, test } from 'bun:test';
import { pendingRequestForMe, voteEvent } from '../src/lib/vote-events';

const base = { optionIds: ['a', 'b', 'c'], status: 'pending', pickedId: null, sentAt: '2026-11-30T20:00:00Z', fromMemberId: 'm-thamer', fromName: 'Thamer', pickedBy: null, pickedByName: null };

describe('vote events', () => {
  test("partner's new request is a request for me", () => {
    expect(voteEvent(null, base, 'm-sara')).toEqual({ type: 'request', from: 'Thamer' });
  });
  test('my own request is not', () => {
    expect(voteEvent(null, base, 'm-thamer')).toBeNull();
  });
  test('same request seen again is not new', () => {
    expect(voteEvent(base, base, 'm-sara')).toBeNull();
  });
  test('partner picking my request is a pick', () => {
    const next = { ...base, status: 'picked', pickedId: 'b', pickedBy: 'm-sara', pickedByName: 'Sara' };
    expect(voteEvent(base, next, 'm-thamer')).toEqual({ type: 'picked', by: 'Sara', recipeId: 'b' });
  });
  test('my own pick does not alert me', () => {
    const next = { ...base, status: 'picked', pickedId: 'b', pickedBy: 'm-sara', pickedByName: 'Sara' };
    expect(voteEvent(base, next, 'm-sara')).toBeNull();
  });
  test('an old pick arriving on a fresh phone does not alert', () => {
    const next = { ...base, status: 'picked', pickedId: 'b', pickedBy: 'm-sara', pickedByName: 'Sara' };
    expect(voteEvent(null, next, 'm-thamer')).toBeNull();
  });
  test('pending request for me', () => {
    expect(pendingRequestForMe(base, 'm-sara')).toBe(true);
    expect(pendingRequestForMe(base, 'm-thamer')).toBe(false);
    expect(pendingRequestForMe(null, 'm-sara')).toBe(false);
  });
});
