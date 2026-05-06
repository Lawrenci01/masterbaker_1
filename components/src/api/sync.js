// @ts-nocheck
import { get, post } from './client';

export const syncApi = {
  // Pull everything in one shot: user profile (with avatar_url), total_points,
  // game_sessions, points_log, badges, leaderboard rank.
  pull: () => get('/api/sync/pull'),

  // Push offline game-progress entries accumulated while offline.
  // entries: [{ game_id, game_type_id, score, total_items, points_earned, played_at, client_ref_id }]
  pushGameProgress: (entries) => post('/api/sync/game-progress', { entries }),

  // Push offline coin/points entries accumulated while offline.
  // entries: [{ amount, logged_at, client_ref_id }]
  pushCoins: (entries) => post('/api/sync/coins', { entries }),
};
