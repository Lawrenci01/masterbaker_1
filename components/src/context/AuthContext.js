// @ts-nocheck
import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi } from '../api/auth';
import { gamificationApi, progressApi } from '../api/progress';
import { studentApi } from '../api/student';
import { usersApi } from '../api/users';
import { syncApi } from '../api/sync';
import { flushAllQueues } from '../utils/offlineQueue';

const AuthContext = createContext(null);

const USER_KEY = 'userData';

// All data keys are scoped to the user's ID so data never bleeds between accounts.
const coinsKey    = (uid) => `userCoins_${uid}`;
const progressKey = (uid) => `gameProgress_${uid}`;
const avatarKey   = (uid) => `custom_profile_image_${uid}`;

const getUserId = (u) => u?.id ?? u?.user_id ?? u?.student_id ?? u?.uid ?? null;

export function AuthProvider({ children }) {
  const [user,         setUser]         = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [coins,        setCoins]        = useState(0);
  const [gameProgress, setGameProgress] = useState({});
  const [profileImage, setProfileImage] = useState(null);

  const saveCoins = async (pts, uid) => {
    setCoins(pts);
    if (uid) await AsyncStorage.setItem(coinsKey(uid), String(pts));
  };

  // Single pull: refreshes user profile (avatar_url included), total_points,
  // game_sessions, and game_progress from the server in one request.
  const syncPull = async (uid) => {
    try {
      const res = await syncApi.pull();
      const { user: fresh, total_points, game_sessions } = res ?? {};

      // Update user profile and avatar
      if (fresh && getUserId(fresh)) {
        setUser(fresh);
        await AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh));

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
      }

      // Update coins — take max of server and local so a buggy backend (role_id
      // issue) that returns 0 can never wipe a real balance stored locally.
      if (typeof total_points === 'number') {
        const coinsUid   = uid ?? getUserId(fresh);
        const storedRaw  = coinsUid ? await AsyncStorage.getItem(coinsKey(coinsUid)) : null;
        const localCoins = storedRaw ? Number(storedRaw) : 0;
        await saveCoins(Math.max(total_points, localCoins), coinsUid);
      }

      // Always refresh profile image from /api/users/me — sync/pull may return
      // a wrong user when the backend has the role_id bug.
      fetchUserFallback(uid);

      return res;
    } catch {
      // Fallback to individual calls if sync/pull isn't available yet
      await fetchUserFallback(uid);
      await fetchCoinsFallback(uid);
    }
  };

  // Kept as fallbacks in case the sync endpoint isn't deployed yet
  const fetchUserFallback = async (uid) => {
    try {
      const res   = await usersApi.getMe();
      const fresh = res?.data ?? res?.user ?? res;
      if (!fresh || !getUserId(fresh)) return;
      setUser(fresh);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh));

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

  const fetchCoinsFallback = async (uid) => {
    try {
      const g   = await gamificationApi.getPoints();
      const raw = g?.data ?? g;
      const pts = raw?.points ?? raw?.total_points ?? raw?.score ?? raw?.coins ?? 0;
      // Never let a server 0 wipe a real local balance
      const storedRaw  = uid ? await AsyncStorage.getItem(coinsKey(uid)) : null;
      const localCoins = storedRaw ? Number(storedRaw) : 0;
      await saveCoins(Math.max(pts, localCoins), uid);
    } catch {
      if (uid) {
        const stored = await AsyncStorage.getItem(coinsKey(uid));
        if (stored !== null) setCoins(Number(stored));
      }
    }
  };

  const fetchProgress = async (uid) => {
    try {
      if (uid) {
        const stored = await AsyncStorage.getItem(progressKey(uid));
        if (stored) setGameProgress(JSON.parse(stored));
      }
    } catch {}
    try {
      const res = await progressApi.getMyProgress();
      const raw = res?.data ?? res;
      const serverProgress = raw?.game_progress;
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
            const [[, storedCoins], [, storedProg], [, storedImg]] =
              await AsyncStorage.multiGet([coinsKey(uid), progressKey(uid), avatarKey(uid)]);
            if (storedCoins !== null) setCoins(Number(storedCoins));
            if (storedProg  !== null) setGameProgress(JSON.parse(storedProg));
            const backendImg =
              parsedUser.profile_image_url ?? parsedUser.profile_image ??
              parsedUser.avatar_url        ?? parsedUser.avatar         ?? null;
            const imgToUse = storedImg ?? backendImg;
            if (imgToUse) setProfileImage(imgToUse);
          }

          syncPull(uid);
          fetchProgress(uid);
          flushAllQueues(uid); // send anything queued while offline
        }
      } catch {
        await AsyncStorage.multiRemove(['accessToken', 'refreshToken', USER_KEY]);
      } finally {
        setLoading(false);
      }
    })();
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

    // Clear previous user's in-memory state before loading new user's data
    setGameProgress({});
    setProfileImage(null);
    setCoins(0);
    setUser(me);

    const loginPts =
      me?.points   ?? me?.total_points   ?? me?.score   ?? me?.coins   ??
      data?.points ?? data?.total_points ?? data?.score ?? data?.coins ?? null;
    if (loginPts !== null) await saveCoins(Number(loginPts), uid);

    // Load this user's avatar — prefer local (custom), fall back to backend-stored URL
    if (uid) {
      const savedImg = await AsyncStorage.getItem(avatarKey(uid));
      const backendImg =
        me.profile_image_url ?? me.profile_image ??
        me.avatar_url        ?? me.avatar         ?? null;
      const imgToUse = savedImg ?? backendImg;
      if (imgToUse) setProfileImage(imgToUse);
    }

    syncPull(uid);
    fetchProgress(uid);
    flushAllQueues(uid); // send anything queued while offline
    return me;
  };

  const logout = async () => {
    await AsyncStorage.multiRemove(['accessToken', 'refreshToken', USER_KEY]);
    // Reset all in-memory state so the next user sees a clean slate
    setUser(null);
    setCoins(0);
    setGameProgress({});
    setProfileImage(null);
  };

  const addCoins = (amount) => {
    const uid = getUserId(user);
    setCoins((prev) => {
      const next = prev + amount;
      if (uid) AsyncStorage.setItem(coinsKey(uid), String(next)).catch(() => {});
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

    // Build a self-contained data URL from the base64 string.
    // Storing this in the user profile record means any device that calls
    // getMe() receives the image data directly — no file server required.
    const displayUrl = uri;
    setProfileImage(displayUrl); // optimistic preview

    try {
      const formData = new FormData();
      if (base64) {
        // Convert in-memory base64 to a blob via data URI — avoids file:// stream issues on Android
        const localRes = await fetch(`data:image/jpeg;base64,${base64}`);
        const blob = await localRes.blob();
        formData.append('avatar', blob, 'avatar.jpg');
      } else {
        formData.append('avatar', { uri, name: 'avatar.jpg', type: 'image/jpeg' });
      }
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
      console.warn('[updateProfileImage] Profile update failed:', err?.message ?? err);
    }
  };

  return (
    <AuthContext.Provider value={{
      user, loading, coins, gameProgress, profileImage,
      login, logout, setUser,
      syncPull: () => syncPull(getUserId(user)),
      refreshCoins: () => fetchCoinsFallback(getUserId(user)),
      addCoins, unlockLevel, updateProfileImage,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
