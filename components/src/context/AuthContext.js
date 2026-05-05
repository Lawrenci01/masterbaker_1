// @ts-nocheck
import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi } from '../api/auth';
import { gamificationApi, progressApi } from '../api/progress';
import { studentApi } from '../api/student';
import { usersApi } from '../api/users';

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

  // Fetch fresh user data from server, update cache and profile image
  const fetchUser = async (uid) => {
    try {
      const res  = await usersApi.getMe();
      const fresh = res?.data ?? res?.user ?? res;
      if (!fresh || !getUserId(fresh)) return;
      setUser(fresh);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh));
      // Only update profile image if user has no local override
      const localImg = uid ? await AsyncStorage.getItem(avatarKey(uid)) : null;
      if (!localImg) {
        const serverImg =
          fresh.profile_image_url ?? fresh.profile_image ??
          fresh.avatar_url        ?? fresh.avatar         ?? null;
        if (serverImg) {
          setProfileImage(serverImg);
          if (uid) await AsyncStorage.setItem(avatarKey(uid), serverImg);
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

          fetchCoins(uid);
          fetchProgress(uid);
          fetchUser(uid);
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

    fetchCoins(uid);
    fetchProgress(uid);
    fetchUser(uid);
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
      if (uid) AsyncStorage.setItem(coinsKey(uid), String(next));
      if (amount > 0) {
        studentApi.addPoints({ points: amount }).catch(() => {});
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

  const updateProfileImage = async (uri) => {
    const uid = getUserId(user);
    setProfileImage(uri);

    let urlToStore = uri;

    // Try to upload to server so the image persists across devices
    if (uri) {
      try {
        const formData = new FormData();
        formData.append('avatar', { uri, name: 'avatar.jpg', type: 'image/jpeg' });
        const res = await usersApi.uploadAvatar(formData);
        const remoteUrl =
          res?.data?.profile_image_url ?? res?.data?.url ??
          res?.profile_image_url       ?? res?.url       ?? null;
        if (remoteUrl) {
          urlToStore = remoteUrl;
          setProfileImage(remoteUrl);
        }
      } catch {}
    }

    if (uid) {
      if (urlToStore) {
        await AsyncStorage.setItem(avatarKey(uid), urlToStore);
      } else {
        await AsyncStorage.removeItem(avatarKey(uid));
      }
    }
  };

  return (
    <AuthContext.Provider value={{
      user, loading, coins, gameProgress, profileImage,
      login, logout, setUser,
      refreshCoins: () => fetchCoins(getUserId(user)),
      addCoins, unlockLevel, updateProfileImage,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
