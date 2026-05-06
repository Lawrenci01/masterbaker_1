// @ts-nocheck
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { flushAllQueues } from '../utils/offlineQueue';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi } from '../api/auth';
import { gamificationApi, progressApi, achievementsApi } from '../api/progress';
import { studentApi } from '../api/student';
import { usersApi } from '../api/users';
import { syncApi } from '../api/sync';
import { BASE_URL } from '../api/client';

const AuthContext = createContext(null);

const USER_KEY = 'userData';

// All data keys are scoped to the user's ID so data never bleeds between accounts.
const coinsKey    = (uid) => `userCoins_${uid}`;
const progressKey = (uid) => `gameProgress_${uid}`;
const avatarKey   = (uid) => `custom_profile_image_${uid}`;
const achKey      = (uid) => uid ? `userAchievements_${uid}` : 'userAchievements';

const getUserId = (u) => u?.id ?? u?.user_id ?? u?.student_id ?? u?.uid ?? null;

export function AuthProvider({ children }) {
  const [user,         setUser]         = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [coins,        setCoins]        = useState(0);
  const [gameProgress, setGameProgress] = useState({});
  const [profileImage, setProfileImage] = useState(null);

  // Always-current user ref so the flush interval never captures a stale uid
  const userRef = useRef(null);
  useEffect(() => { userRef.current = user; }, [user]);

  // Monotonically-increasing session token. Bumped on every login/logout so
  // in-flight robustSync calls from the previous session bail out before
  // writing any React state — prevents old user's data from leaking into a
  // newly-logged-in account.
  const sessionRef = useRef(0);

  const saveCoins = async (pts, uid) => {
    setCoins(pts);
    if (uid) await AsyncStorage.setItem(coinsKey(uid), String(pts));
  };

  // Each fetcher accepts an optional sessionId. If the session has since
  // been superseded (login/logout happened), the fetcher returns early
  // without touching any React state.

  const fetchUser = async (uid, sessionId) => {
    try {
      const res  = await usersApi.getMe();
      if (sessionId !== undefined && sessionRef.current !== sessionId) return;
      // /api/student/profile returns { user: {...}, points: { total: N }, ... }
      const fresh = res?.user ?? res?.data ?? res;
      if (!fresh || !getUserId(fresh)) return;
      setUser(fresh);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh));

      // Extract points — check the profile envelope first, then the user object
      const serverPoints =
        res?.points?.total ??
        fresh.points ?? fresh.total_points ?? fresh.score ?? fresh.coins ?? null;
      if (serverPoints !== null && uid) {
        await saveCoins(Number(serverPoints), uid);
      }

      const serverImg =
        fresh.profile_image_url ?? fresh.profile_image ??
        fresh.avatar_url        ?? fresh.avatar         ?? null;

      if (serverImg) {
        setProfileImage(serverImg);
        if (uid) await AsyncStorage.setItem(avatarKey(uid), serverImg);
      } else {
        const localImg = uid ? await AsyncStorage.getItem(avatarKey(uid)) : null;
        if (localImg && (localImg.startsWith('http://') || localImg.startsWith('https://'))) {
          setProfileImage(localImg);
        }
      }
    } catch {}
  };

  const fetchCoins = async (uid, sessionId) => {
    try {
      const g   = await gamificationApi.getPoints();
      if (sessionId !== undefined && sessionRef.current !== sessionId) return;
      const raw = g?.data ?? g;
      const pts = raw?.points ?? raw?.total_points ?? raw?.score ?? raw?.coins ?? 0;
      await saveCoins(pts, uid);
    } catch {
      if (uid) {
        const stored = await AsyncStorage.getItem(coinsKey(uid));
        if (sessionId !== undefined && sessionRef.current !== sessionId) return;
        if (stored !== null) setCoins(Number(stored));
      }
    }
  };

  const fetchProgress = async (uid, sessionId) => {
    // First hydrate from local storage so UI is instant
    try {
      if (uid) {
        const stored = await AsyncStorage.getItem(progressKey(uid));
        if (sessionId !== undefined && sessionRef.current !== sessionId) return;
        if (stored) setGameProgress(JSON.parse(stored));
      }
    } catch {}
    // Then merge server progress (server wins for newly unlocked levels)
    try {
      const res = await progressApi.getMyProgress();
      if (sessionId !== undefined && sessionRef.current !== sessionId) return;
      const raw = res?.data ?? res;
      const serverProgress = raw?.game_progress ?? raw?.progress ?? raw;
      if (serverProgress && typeof serverProgress === 'object') {
        setGameProgress((prev) => {
          const merged = { ...prev };
          for (const [gameId, levels] of Object.entries(serverProgress)) {
            if (Array.isArray(levels)) {
              const existing = merged[gameId] || [];
              merged[gameId] = Array.from(new Set([...existing, ...levels]));
            }
          }
          if (uid) AsyncStorage.setItem(progressKey(uid), JSON.stringify(merged));
          return merged;
        });
      }
    } catch {}
  };

  const fetchAchievements = async (uid, sessionId) => {
    if (!uid) return;
    try {
      const res = await achievementsApi.getMine();
      if (sessionId !== undefined && sessionRef.current !== sessionId) return;
      // Backend GET /api/student/achievements returns { total_points, games_played, badges: [...] }
      const rawList = Array.isArray(res)
        ? res
        : (res?.badges ?? res?.achievements ?? res?.data ?? res?.student_achievements ?? []);
      // Backend returns { badge_id: <number>, name: "<slug>", ... }
      // Prefer a.name (slug) so icon lookups resolve correctly; fall back to badge_id number.
      const apiList = rawList.map((a) => ({
        ...a,
        id: a.id ?? a.name ?? a.slug ?? a.badge_id ?? a.achievement_id,
      }));

      const localRaw = await AsyncStorage.getItem(achKey(uid));
      if (sessionId !== undefined && sessionRef.current !== sessionId) return;
      const rawLocal = localRaw ? JSON.parse(localRaw) : [];

      // Strip stale numeric badge IDs (old "Perfect Score", "First Win" auto-badges)
      const localList = rawLocal.filter((m) => {
        const id = m.id ?? m.name ?? m.badge_id;
        return id !== undefined && id !== null && isNaN(Number(String(id)));
      });

      // Local list is primary (has counts), API fills in missing ones
      const merged = [...localList];
      for (const a of apiList) {
        const aid = a.id;
        if (aid !== undefined && aid !== null && !merged.find((m) =>
          (m.id ?? m.name) === aid
        )) {
          merged.push({ ...a, count: a.count ?? 1 });
        }
      }

      if (merged.length !== rawLocal.length) {
        await AsyncStorage.setItem(achKey(uid), JSON.stringify(merged));
      }
    } catch (err) {
      console.warn('[fetchAchievements] Failed:', err.message);
    }
  };

  /**
   * Full robust sync. sessionId must match sessionRef.current — if the user
   * has logged out or a new user has logged in since this call was dispatched,
   * every fetcher will bail before touching any React state.
   */
  const robustSync = async (uid, sessionId) => {
    if (!uid) return;
    if (sessionId !== undefined && sessionRef.current !== sessionId) return;
    console.log('[robustSync] Starting individual fetchers for UID:', uid);

    await Promise.allSettled([
      fetchUser(uid, sessionId),
      fetchCoins(uid, sessionId),
      fetchProgress(uid, sessionId),
      fetchAchievements(uid, sessionId),
      import('../utils/offlineQueue').then(({ flushAllQueues }) => flushAllQueues(uid)).catch(() => {}),
    ]);
  };

  // Restore session on app start
  useEffect(() => {
    (async () => {
      try {
        const [[, accessToken], [, savedUser]] = await AsyncStorage.multiGet([
          'accessToken',
          USER_KEY,
        ]);

        if (accessToken && savedUser) {
          const parsedUser = JSON.parse(savedUser);
          const uid = getUserId(parsedUser);
          setUser(parsedUser);

          if (uid) {
            // Instant hydration from local storage
            const [[, storedCoins], [, storedProg], [, storedImg]] =
              await AsyncStorage.multiGet([coinsKey(uid), progressKey(uid), avatarKey(uid)]);
            if (storedCoins !== null) setCoins(Number(storedCoins));
            if (storedProg  !== null) setGameProgress(JSON.parse(storedProg));

            const backendImg =
              parsedUser.profile_image_url ?? parsedUser.profile_image ??
              parsedUser.avatar_url        ?? parsedUser.avatar         ?? null;
            const imgToUse = storedImg ?? backendImg;
            if (imgToUse) setProfileImage(imgToUse);

            // Capture session ID before any awaits; background sync belongs to this session.
            const mySession = sessionRef.current;
            robustSync(uid, mySession);
          }
        }
      } catch (err) {
        console.warn('[RestoreSession] Failed:', err.message);
        await AsyncStorage.multiRemove(['accessToken', 'refreshToken', USER_KEY]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Flush offline queues every 30 s while the user is logged in
  useEffect(() => {
    const id = setInterval(() => {
      const uid = getUserId(userRef.current);
      if (uid) flushAllQueues(uid).catch(() => {});
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  const login = async (email, password) => {
    // Invalidate in-flight syncs from any previous session immediately —
    // before any awaits — so there is zero window where old async callbacks
    // can write state after we start logging in a new user.
    sessionRef.current += 1;
    const mySession = sessionRef.current;

    const data = await authApi.login(email, password);

    const access  = data.accessToken  || data.token  || data.access_token;
    const refresh = data.refreshToken || data.refresh || data.refresh_token;
    if (access)  await AsyncStorage.setItem('accessToken',  access);
    if (refresh) await AsyncStorage.setItem('refreshToken', refresh);

    const me  = data.user ?? data.student ?? data.teacher ?? data.data ?? data;
    const uid = getUserId(me);

    // If a DIFFERENT user is logging in, wipe the previous user's scoped
    // AsyncStorage keys so their cached data cannot bleed into this session.
    // This also covers UID-recycling: a new account that got an old UID will
    // start with a clean slate instead of seeing the old UID's cached data.
    try {
      const prevRaw = await AsyncStorage.getItem(USER_KEY);
      if (prevRaw) {
        const prevUid = getUserId(JSON.parse(prevRaw));
        if (prevUid && prevUid !== uid) {
          await AsyncStorage.multiRemove([
            coinsKey(prevUid),
            progressKey(prevUid),
            avatarKey(prevUid),
            achKey(prevUid),
          ]);
        }
      }
    } catch {}

    await AsyncStorage.setItem(USER_KEY, JSON.stringify(me));

    // Reset memory state for new user
    setGameProgress({});
    setProfileImage(null);
    setCoins(0);
    setUser(me);

    const loginPts =
      me?.points   ?? me?.total_points   ?? me?.score   ?? me?.coins   ??
      data?.points ?? data?.total_points ?? data?.score ?? data?.coins ?? null;
    if (loginPts !== null) await saveCoins(Number(loginPts), uid);

    if (uid) {
      const savedImg = await AsyncStorage.getItem(avatarKey(uid));
      const backendImg =
        me.profile_image_url ?? me.profile_image ??
        me.avatar_url        ?? me.avatar         ?? null;
      const imgToUse = savedImg ?? backendImg;
      if (imgToUse) setProfileImage(imgToUse);

      // Sync is bound to this session — stale calls from a previous login won't
      // be able to overwrite state after this point.
      robustSync(uid, mySession);
    }

    return me;
  };

  const logout = async () => {
    // Kill all in-flight syncs before any async work — must be first line.
    sessionRef.current += 1;
    await AsyncStorage.multiRemove(['accessToken', 'refreshToken', USER_KEY]);
    setUser(null);
    setCoins(0);
    setGameProgress({});
    setProfileImage(null);
  };

  const addCoins = (amount) => {
    if (!amount) return;
    const uid = getUserId(user);
    setCoins((prev) => {
      const next = prev + amount;
      if (uid) {
        AsyncStorage.setItem(coinsKey(uid), String(next)).catch(() => {});

        studentApi.addPoints({ points: amount }).catch((err) => {
          const isNetwork = err instanceof TypeError ||
                           err?.message?.includes('Network') ||
                           err?.message?.includes('fetch');
          if (isNetwork) {
            import('../utils/offlineQueue').then(({ queueCoinEntry }) => {
              queueCoinEntry(uid, amount, 'Game reward');
            });
          }
        });
      }
      return next;
    });
  };

  const unlockLevel = async (gameId, levelId) => {
    const uid = getUserId(user);
    setGameProgress((prev) => {
      const current = prev[gameId] || [];
      if (current.includes(levelId)) return prev;
      const next = { ...prev, [gameId]: [...current, levelId] };
      if (uid) AsyncStorage.setItem(progressKey(uid), JSON.stringify(next));
      progressApi.updateProgress({ game_progress: next }).catch(() => {});
      return next;
    });
  };

  const updateProfileImage = async (uri, base64 = null) => {
    const uid = getUserId(user);

    if (!uri) {
      setProfileImage(null);
      if (uid) await AsyncStorage.removeItem(avatarKey(uid));
      return;
    }

    setProfileImage(uri); // optimistic preview

    try {
      const formData = new FormData();
      formData.append('avatar', {
        uri: uri,
        name: 'profile_avatar.jpg',
        type: 'image/jpeg',
      });
      // Fallback field name for some backends
      formData.append('image', {
        uri: uri,
        name: 'profile_avatar.jpg',
        type: 'image/jpeg',
      });
      formData.append('upload_type', 'profile_avatar');

      const res = await usersApi.uploadAvatar(formData);

      // Robust parsing: check nested data, user object, or top-level fields
      const fresh = res?.data ?? res?.user ?? res?.student ?? res;
      const remoteUrl =
        fresh?.profile_image_url ?? fresh?.profile_image ??
        fresh?.avatar_url        ?? fresh?.avatar        ??
        fresh?.url               ?? fresh?.secure_url    ??
        fresh?.image_url         ?? null;

      if (remoteUrl) {
        setProfileImage(remoteUrl);
        if (uid) await AsyncStorage.setItem(avatarKey(uid), remoteUrl);
        
        // If the response contains the updated user object or the 'fresh' object looks like a user
        const updatedUser = res?.user ?? res?.student ?? (res?.id ? res : null);
        if (updatedUser && getUserId(updatedUser)) {
          setUser(updatedUser);
          await AsyncStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
        }
      } else {
        // If no URL returned but request succeeded, keep local URI as fallback
        if (uid) await AsyncStorage.setItem(avatarKey(uid), uri);
      }
    } catch (err) {
      console.warn('[updateProfileImage] Profile update failed:', err.message || err);
      // Keep optimistic local URI so user doesn't see a broken image immediately
      if (uid) await AsyncStorage.setItem(avatarKey(uid), uri);
    }
  };

  return (
    <AuthContext.Provider value={{
      user, loading, coins, gameProgress, profileImage,
      login, logout, setUser, setGameProgress,
      refreshCoins: () => fetchCoins(getUserId(user)),
      addCoins, unlockLevel, updateProfileImage,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
