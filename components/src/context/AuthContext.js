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

  // Fetch fresh user data from server, update cache and profile image
  const fetchUser = async (uid) => {
    try {
      const res  = await usersApi.getMe();
      // /api/student/profile returns { user: {...}, points: { total: N }, ... }
      // Fallback covers other shapes like { data: {...} } or a flat user object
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
        // Server has a URL — always use it (source of truth across devices)
        setProfileImage(serverImg);
        if (uid) await AsyncStorage.setItem(avatarKey(uid), serverImg);
      } else {
        // No server image — keep local only if it is already a remote URL.
        const localImg = uid ? await AsyncStorage.getItem(avatarKey(uid)) : null;
        if (localImg && (localImg.startsWith('http://') || localImg.startsWith('https://'))) {
          setProfileImage(localImg);
        }
      }
    } catch {}
  };

  const saveCoins = async (pts, uid) => {
    setCoins(pts);
    if (uid) await AsyncStorage.setItem(coinsKey(uid), String(pts));
  };

  const fetchCoins = async (uid) => {
    try {
      const g   = await gamificationApi.getPoints();
      const raw = g?.data ?? g;
      const pts = raw?.points ?? raw?.total_points ?? raw?.score ?? raw?.coins ?? 0;
      await saveCoins(pts, uid);
    } catch {
      if (uid) {
        const stored = await AsyncStorage.getItem(coinsKey(uid));
        if (stored !== null) setCoins(Number(stored));
      }
    }
  };

  const fetchProgress = async (uid) => {
    // First hydrate from local storage so UI is instant
    try {
      if (uid) {
        const stored = await AsyncStorage.getItem(progressKey(uid));
        if (stored) setGameProgress(JSON.parse(stored));
      }
    } catch {}
    // Then merge server progress (server wins for newly unlocked levels)
    try {
      const res = await progressApi.getMyProgress();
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

  const fetchAchievements = async (uid) => {
    if (!uid) return;
    try {
      const res = await achievementsApi.getMine();
      // Handle various response formats: list, {data: list}, {achievements: list}
      const apiList = Array.isArray(res) 
        ? res 
        : (res?.achievements ?? res?.data ?? res?.student_achievements ?? []);
      
      const localRaw = await AsyncStorage.getItem(achKey(uid));
      const localList = localRaw ? JSON.parse(localRaw) : [];

      // Merge: Local list is primary (has counts), API fills in missing ones
      const merged = [...localList];
      for (const a of apiList) {
        const aid = a.id ?? a.achievement_id ?? a.slug;
        if (aid && !merged.find((m) => (m.id ?? m.achievement_id) === aid)) {
          merged.push({ ...a, id: aid, count: a.count ?? 1 });
        }
      }
      
      if (merged.length > localList.length) {
        await AsyncStorage.setItem(achKey(uid), JSON.stringify(merged));
      }
    } catch (err) {
      console.warn('[fetchAchievements] Failed:', err.message);
    }
  };

  /**
   * Performs a full robust sync by calling all individual fetchers.
   * We avoid syncApi.pull() as it currently returns 404 on the server.
   */
  const robustSync = async (uid) => {
    if (!uid) return;
    console.log('[robustSync] Starting individual fetchers for UID:', uid);
    
    // Run in parallel for speed
    await Promise.allSettled([
      fetchUser(uid),
      fetchCoins(uid),
      fetchProgress(uid),
      fetchAchievements(uid),
      // Flush offline queues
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
            
            // Background robust sync
            robustSync(uid);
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
    const data = await authApi.login(email, password);

    const access  = data.accessToken  || data.token  || data.access_token;
    const refresh = data.refreshToken || data.refresh || data.refresh_token;
    if (access)  await AsyncStorage.setItem('accessToken',  access);
    if (refresh) await AsyncStorage.setItem('refreshToken', refresh);

    const me  = data.user ?? data.student ?? data.teacher ?? data.data ?? data;
    const uid = getUserId(me);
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
      
      // Immediate robust sync
      robustSync(uid);
    }

    return me;
  };

  const logout = async () => {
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
        
        // Proactive sync to server
        studentApi.addPoints({ points: amount }).catch((err) => {
          // If network error, queue it for later sync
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
      
      // Standard file object for React Native FormData
      formData.append('avatar', {
        uri: uri,
        name: 'avatar.jpg',
        type: 'image/jpeg',
      });
      
      // Adding a dummy field AFTER the file can help prevent "Unexpected end of form"
      // because it ensures the multipart parser doesn't stop immediately after the file stream.
      formData.append('upload_type', 'profile_avatar');

      const res = await usersApi.uploadAvatar(formData);
      
      const fresh = res?.data ?? res?.user ?? res;
      const remoteUrl =
        fresh?.profile_image_url ?? fresh?.profile_image ??
        fresh?.avatar_url        ?? fresh?.avatar         ?? null;

      if (remoteUrl) {
        setProfileImage(remoteUrl);
        if (uid) await AsyncStorage.setItem(avatarKey(uid), remoteUrl);
        if (fresh && getUserId(fresh)) {
          setUser(fresh);
          await AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh));
        }
      } else {
        if (uid) await AsyncStorage.setItem(avatarKey(uid), uri);
      }
    } catch (err) {
      if (uid) await AsyncStorage.setItem(avatarKey(uid), uri);
      console.warn('[updateProfileImage] Profile update failed:', err.message || err);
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
