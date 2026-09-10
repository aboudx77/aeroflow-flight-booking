import { redis as defaultRedis } from './redis';
import type { Redis } from '@upstash/redis';

/**
 * Seat Lock Configuration Constants
 */
export const SEAT_LOCK_TTL_SECONDS = 600; // 10 minutes (600 seconds)
export const SEAT_LOCK_PREFIX = 'seat_lock';

/**
 * Generates the standardized Redis key for a seat lock:
 * Pattern: `seat_lock:{flightId}:{seatId}`
 */
export function getSeatLockKey(flightId: string, seatId: string): string {
  return `${SEAT_LOCK_PREFIX}:${flightId}:${seatId}`;
}

/**
 * Lua script for atomic, ownership-verified lock release.
 * Ensures a seat is unlocked ONLY if the lock value matches the requesting userId.
 */
const RELEASE_SEAT_LUA_SCRIPT = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

/**
 * 1. holdSeat(flightId, seatId, userId)
 *
 * Atomically locks a seat for 10 minutes using Redis `NX` (Not Exists) flag.
 * Command: `SET seat_lock:{flightId}:{seatId} {userId} NX EX 600`
 *
 * @param flightId - The unique identifier of the flight
 * @param seatId - The unique identifier of the seat (or seat number)
 * @param userId - The unique identifier of the user (e.g. Clerk user ID)
 * @param client - Optional Redis client override for testing or custom configuration
 * @returns `true` if locked successfully, `false` if already taken / locked
 */
export async function holdSeat(
  flightId: string,
  seatId: string,
  userId: string,
  client: Redis = defaultRedis
): Promise<boolean> {
  if (!flightId || !seatId || !userId) {
    throw new Error('flightId, seatId, and userId are required to hold a seat.');
  }

  const key = getSeatLockKey(flightId, seatId);

  // SET key userId NX EX 600
  const result = await client.set(key, userId, {
    nx: true,
    ex: SEAT_LOCK_TTL_SECONDS,
  });

  // Upstash returns 'OK' on success, or null if key already exists (NX condition failed)
  return result === 'OK';
}

/**
 * 2. releaseSeat(flightId, seatId, userId)
 *
 * Releases/unlocks the seat ONLY if it belongs to the specified user.
 * Executes an atomic Lua script to compare-and-delete.
 *
 * @param flightId - The unique identifier of the flight
 * @param seatId - The unique identifier of the seat
 * @param userId - The unique identifier of the user who holds the lock
 * @param client - Optional Redis client override
 * @returns `true` if unlocked successfully, `false` if not owned by this user or lock expired
 */
export async function releaseSeat(
  flightId: string,
  seatId: string,
  userId: string,
  client: Redis = defaultRedis
): Promise<boolean> {
  if (!flightId || !seatId || !userId) {
    throw new Error('flightId, seatId, and userId are required to release a seat.');
  }

  const key = getSeatLockKey(flightId, seatId);

  // Execute Lua script to guarantee atomic compare-and-delete
  const result = await client.eval<string[], number>(
    RELEASE_SEAT_LUA_SCRIPT,
    [key],
    [userId]
  );

  return result === 1;
}

/**
 * 3. getLockedSeatsForFlight(flightId)
 *
 * Scans and returns a list of all currently locked seat IDs for a given flight.
 * Used by the UI seat map to mark seats as unavailable/held in real-time.
 *
 * @param flightId - The unique identifier of the flight
 * @param client - Optional Redis client override
 * @returns Array of locked seat IDs (e.g. `['12A', '14C']` or UUIDs)
 */
export async function getLockedSeatsForFlight(
  flightId: string,
  client: Redis = defaultRedis
): Promise<string[]> {
  if (!flightId) {
    throw new Error('flightId is required to fetch locked seats.');
  }

  const pattern = `${SEAT_LOCK_PREFIX}:${flightId}:*`;
  const prefix = `${SEAT_LOCK_PREFIX}:${flightId}:`;

  const keys = await client.keys(pattern);

  if (!keys || keys.length === 0) {
    return [];
  }

  // Extract the seatId by removing the prefix `seat_lock:{flightId}:`
  return keys
    .filter((k) => k.startsWith(prefix))
    .map((k) => k.slice(prefix.length))
    .filter((seatId) => seatId.length > 0);
}

// ==========================================
// Additional Convenience Utilities
// ==========================================

/**
 * Checks if a specific seat is currently locked.
 */
export async function isSeatLocked(
  flightId: string,
  seatId: string,
  client: Redis = defaultRedis
): Promise<boolean> {
  const key = getSeatLockKey(flightId, seatId);
  const exists = await client.exists(key);
  return exists === 1;
}

/**
 * Retrieves the userId currently holding the lock for a seat, or null if unlocked.
 */
export async function getSeatLockHolder(
  flightId: string,
  seatId: string,
  client: Redis = defaultRedis
): Promise<string | null> {
  const key = getSeatLockKey(flightId, seatId);
  return client.get<string>(key);
}

/**
 * Gets the remaining TTL in seconds for a locked seat.
 * Returns remaining seconds, or -2 if the key does not exist.
 */
export async function getSeatLockRemainingTtl(
  flightId: string,
  seatId: string,
  client: Redis = defaultRedis
): Promise<number> {
  const key = getSeatLockKey(flightId, seatId);
  return client.ttl(key);
}
