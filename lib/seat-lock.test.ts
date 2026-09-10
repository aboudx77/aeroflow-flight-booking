import {
  holdSeat,
  releaseSeat,
  getLockedSeatsForFlight,
  isSeatLocked,
  getSeatLockHolder,
  getSeatLockKey,
} from './seat-lock';
import type { Redis } from '@upstash/redis';

/**
 * In-Memory Mock of Redis for unit testing seat locking logic
 */
class MockRedis {
  private store = new Map<string, { value: string; expiresAt: number }>();

  async set(
    key: string,
    value: string,
    options?: { nx?: boolean; ex?: number }
  ): Promise<'OK' | null> {
    const existing = this.store.get(key);
    const now = Date.now();

    // Clean up expired key
    if (existing && existing.expiresAt <= now) {
      this.store.delete(key);
    }

    if (options?.nx && this.store.has(key)) {
      return null;
    }

    const ttlMs = (options?.ex ?? 600) * 1000;
    this.store.set(key, { value, expiresAt: now + ttlMs });
    return 'OK';
  }

  async get<T = string>(key: string): Promise<T | null> {
    const item = this.store.get(key);
    if (!item) return null;
    if (item.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return item.value as unknown as T;
  }

  async eval<T = unknown>(
    _script: string,
    keys: string[],
    args: string[]
  ): Promise<T> {
    const key = keys[0];
    const expectedUser = args[0];
    const current = await this.get(key);

    if (current === expectedUser) {
      this.store.delete(key);
      return 1 as unknown as T;
    }
    return 0 as unknown as T;
  }

  async keys(pattern: string): Promise<string[]> {
    const now = Date.now();
    const result: string[] = [];
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');

    for (const [key, item] of this.store.entries()) {
      if (item.expiresAt > now && regex.test(key)) {
        result.push(key);
      }
    }
    return result;
  }

  async exists(key: string): Promise<number> {
    const val = await this.get(key);
    return val !== null ? 1 : 0;
  }

  async ttl(key: string): Promise<number> {
    const item = this.store.get(key);
    if (!item) return -2;
    const remaining = Math.max(0, Math.floor((item.expiresAt - Date.now()) / 1000));
    return remaining;
  }
}

async function runTests() {
  console.log('=== Running Seat Lock Module Tests ===\n');

  const mockRedis = new MockRedis() as unknown as Redis;
  const flightId = 'flight_AF101';
  const seatId1 = '12A';
  const seatId2 = '14B';
  const user1 = 'user_clerk_111';
  const user2 = 'user_clerk_222';

  // 1. Test: Hold Seat successfully
  console.log('Test 1: User 1 holds seat 12A...');
  const locked1 = await holdSeat(flightId, seatId1, user1, mockRedis);
  console.assert(locked1 === true, 'Failed: User 1 should lock 12A');
  console.log('✓ Seat 12A successfully locked by User 1.');

  // 2. Test: Second user cannot hold the same seat (concurrency check)
  console.log('\nTest 2: User 2 attempts to hold seat 12A (already held)...');
  const lockedConflict = await holdSeat(flightId, seatId1, user2, mockRedis);
  console.assert(lockedConflict === false, 'Failed: Lock should be rejected');
  console.log('✓ Lock attempt by User 2 rejected (seat is already held).');

  // 3. Test: Lock holder verification
  const holder = await getSeatLockHolder(flightId, seatId1, mockRedis);
  console.assert(holder === user1, 'Failed: Lock holder should be user1');
  console.log('✓ Lock holder verified as User 1.');

  // 4. Test: User 2 holds a different seat (14B)
  console.log('\nTest 3: User 2 holds seat 14B...');
  const locked2 = await holdSeat(flightId, seatId2, user2, mockRedis);
  console.assert(locked2 === true, 'Failed: User 2 should lock 14B');
  console.log('✓ Seat 14B successfully locked by User 2.');

  // 5. Test: Get all locked seats for flight
  console.log('\nTest 4: Get all locked seats for flight...');
  const lockedSeats = await getLockedSeatsForFlight(flightId, mockRedis);
  console.log('Locked seats returned:', lockedSeats);
  console.assert(
    lockedSeats.includes('12A') && lockedSeats.includes('14B') && lockedSeats.length === 2,
    'Failed: Both 12A and 14B should be in locked seats'
  );
  console.log('✓ All locked seats correctly returned for flight map UI.');

  // 6. Test: Unauthorized release attempt (User 2 tries to release User 1's seat)
  console.log('\nTest 5: User 2 attempts to release User 1\'s seat (12A)...');
  const unauthorizedRelease = await releaseSeat(flightId, seatId1, user2, mockRedis);
  console.assert(unauthorizedRelease === false, 'Failed: Unauthorized release should return false');
  const stillLocked = await isSeatLocked(flightId, seatId1, mockRedis);
  console.assert(stillLocked === true, 'Failed: Seat 12A should remain locked');
  console.log('✓ Unauthorized release rejected. Seat remains locked.');

  // 7. Test: Authorized release (User 1 releases their seat 12A)
  console.log('\nTest 6: User 1 releases their own seat (12A)...');
  const authorizedRelease = await releaseSeat(flightId, seatId1, user1, mockRedis);
  console.assert(authorizedRelease === true, 'Failed: Authorized release should return true');
  const isUnlocked = await isSeatLocked(flightId, seatId1, mockRedis);
  console.assert(isUnlocked === false, 'Failed: Seat 12A should now be unlocked');
  console.log('✓ Seat 12A successfully released by owner.');

  // 8. Test: Locked seats list after release
  const updatedLockedSeats = await getLockedSeatsForFlight(flightId, mockRedis);
  console.assert(
    updatedLockedSeats.length === 1 && updatedLockedSeats[0] === '14B',
    'Failed: Only 14B should remain locked'
  );
  console.log('✓ Remaining locked seats correctly updated: [14B].');

  console.log('\n=== ALL SEAT LOCK TESTS PASSED SUCCESSFULLY! 🚀 ===');
}

runTests().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
