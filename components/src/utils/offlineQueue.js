// @ts-nocheck
import AsyncStorage from '@react-native-async-storage/async-storage';
import { studentApi } from '../api/student';
import { syncApi } from '../api/sync';
import { achievementsApi } from '../api/progress';

const GAME_QUEUE_KEY = (uid) => `offlineQueue_game_${uid}`;
const COIN_QUEUE_KEY = (uid) => `offlineQueue_coins_${uid}`;
const ACH_QUEUE_KEY  = (uid) => `offlineQueue_achievements_${uid}`;

const GAME_TYPE_ID = {
  pick_right_ingredient: 1,
  sequential_baking:     2,
  spot_difference:       3,
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const isNetworkError = (err) =>
  err instanceof TypeError ||
  err?.message === 'Network request failed' ||
  err?.message === 'Failed to fetch';

const uid4 = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

// ─── Game result queue ────────────────────────────────────────────────────────

/**
 * Try to submit a game result. If the device is offline, save to the local
 * queue so it syncs on the next app start.
 *
 * payload shape (same as studentApi.submitGameResult):
 *   { game_type, path, level, score, total, is_perfect, points_earned, is_time_attack }
 */
export const submitOrQueueGame = async (uid, payload) => {
  try {
    await studentApi.submitGameResult(payload);
  } catch (err) {
    if (isNetworkError(err) && uid) {
      const key   = GAME_QUEUE_KEY(uid);
      const raw   = await AsyncStorage.getItem(key);
      const queue = raw ? JSON.parse(raw) : [];
      queue.push({
        ...payload,
        queued_at:      new Date().toISOString(),
        client_ref_id:  uid4(),
      });
      await AsyncStorage.setItem(key, JSON.stringify(queue));
    }
    // Server-side errors (4xx / 5xx) are dropped — don't re-queue indefinitely
  }
};

/**
 * Flush queued game results. Called on app startup and after sync.
 * Uses /api/sync/game-progress for bulk submission when possible;
 * falls back to individual submitGameResult calls.
 */
export const flushGameQueue = async (uid) => {
  if (!uid) return;
  const key = GAME_QUEUE_KEY(uid);
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return;

  const queue = JSON.parse(raw);
  if (!queue.length) return;

  // Build sync-format entries for items that have a game_type_id mapping
  const syncEntries = queue
    .filter((e) => GAME_TYPE_ID[e.game_type])
    .map((e) => ({
      game_type_id:  GAME_TYPE_ID[e.game_type],
      path:          e.path,
      level:         e.level,
      score:         e.score         ?? 0,
      total_items:   e.total         ?? 0,
      points_earned: e.points_earned ?? 0,
      played_at:     e.queued_at,
      client_ref_id: e.client_ref_id,
    }));

  // Items without a mapping fall back to the original endpoint
  const fallbackItems = queue.filter((e) => !GAME_TYPE_ID[e.game_type]);

  try {
    if (syncEntries.length > 0) {
      await syncApi.pushGameProgress(syncEntries);
    }
    for (const item of fallbackItems) {
      const { queued_at, client_ref_id, ...payload } = item;
      await studentApi.submitGameResult(payload);
    }
    // All flushed — clear the queue
    await AsyncStorage.removeItem(key);
  } catch (err) {
    if (!isNetworkError(err)) {
      // Server error on individual items: clear queue anyway (avoid re-queuing forever)
      await AsyncStorage.removeItem(key);
    }
    // If still offline, leave the queue intact for next attempt
  }
};

// ─── Coin / points queue ──────────────────────────────────────────────────────

/**
 * Queue a coin/points entry that couldn't be synced while offline.
 * Used for lesson completions or manual coin awards.
 *
 *   { amount, reason }
 */
export const queueCoinEntry = async (uid, amount, reason = '') => {
  if (!uid) return;
  const key   = COIN_QUEUE_KEY(uid);
  const raw   = await AsyncStorage.getItem(key);
  const queue = raw ? JSON.parse(raw) : [];
  queue.push({
    amount,
    reason,
    logged_at:     new Date().toISOString(),
    client_ref_id: uid4(),
  });
  await AsyncStorage.setItem(key, JSON.stringify(queue));
};

/**
 * Flush queued coin entries via /api/sync/coins.
 */
export const flushCoinQueue = async (uid) => {
  if (!uid) return;
  const key = COIN_QUEUE_KEY(uid);
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return;

  const queue = JSON.parse(raw);
  if (!queue.length) return;

  try {
    await syncApi.pushCoins(queue);
    await AsyncStorage.removeItem(key);
  } catch (err) {
    if (!isNetworkError(err)) {
      await AsyncStorage.removeItem(key);
    }
  }
};

// ─── Achievements queue ──────────────────────────────────────────────────────

/**
 * Queue an achievement unlock that failed while offline.
 * entry shape: { id, title, desc } or legacy string (just the id)
 */
export const queueAchievementUnlock = async (uid, achievementId, title, desc) => {
  if (!uid || !achievementId) return;
  const key   = ACH_QUEUE_KEY(uid);
  const raw   = await AsyncStorage.getItem(key);
  const queue = raw ? JSON.parse(raw) : [];
  const entry = { id: achievementId, title: title ?? null, desc: desc ?? null };
  const alreadyQueued = queue.some((q) => (typeof q === 'string' ? q : q.id) === achievementId);
  if (!alreadyQueued) {
    queue.push(entry);
    await AsyncStorage.setItem(key, JSON.stringify(queue));
  }
};

/**
 * Flush queued achievement unlocks.
 */
export const flushAchievementQueue = async (uid) => {
  if (!uid) return;
  const key = ACH_QUEUE_KEY(uid);
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return;

  const queue = JSON.parse(raw);
  if (!queue.length) return;

  const remaining = [];
  for (const entry of queue) {
    // Support both legacy string format and new object format
    const achId = typeof entry === 'string' ? entry : entry.id;
    const title = typeof entry === 'string' ? null : entry.title;
    const desc  = typeof entry === 'string' ? null : entry.desc;
    try {
      await achievementsApi.unlock(achId, uid, title, desc);
    } catch (err) {
      if (isNetworkError(err)) {
        remaining.push(entry);
      }
      // Drop on 4xx/5xx to avoid blocking queue
    }
  }

  if (remaining.length > 0) {
    await AsyncStorage.setItem(key, JSON.stringify(remaining));
  } else {
    await AsyncStorage.removeItem(key);
  }
};

/**
 * Flush all offline queues (games + coins + achievements).
 */
export const flushAllQueues = async (uid) => {
  if (!uid) return;
  await Promise.allSettled([
    flushGameQueue(uid),
    flushCoinQueue(uid),
    flushAchievementQueue(uid)
  ]);
};
