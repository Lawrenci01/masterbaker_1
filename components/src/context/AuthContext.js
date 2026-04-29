// @ts-nocheck
import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi } from '../api/auth';
import { gamificationApi, progressApi } from '../api/progress';

const AuthContext = createContext(null);

const COINS_KEY    = 'userCoins';
const USER_KEY     = 'userData';
const PROGRESS_KEY = 'gameProgress';
const AVATAR_KEY   = 'custom_profile_image';

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [coins, setCoins]     = useState(0);
  const [gameProgress, setGameProgress] = useState({}); // { gameId: [unlockedLevelIds] }
  const [profileImage, setProfileImage] = useState(null);

  const saveCoins = async (pts) => {
    setCoins(pts);
    await AsyncStorage.setItem(COINS_KEY, String(pts));
  };

  const fetchCoins = async () => {
    try {
      const g = await gamificationApi.getPoints();
      const raw = g?.data ?? g;
      const pts = raw?.points ?? raw?.total_points ?? raw?.score ?? raw?.coins ?? 0;
      await saveCoins(pts);
    } catch {
      const stored = await AsyncStorage.getItem(COINS_KEY);
      if (stored !== null) setCoins(Number(stored));
    }
  };

  const fetchProgress = async () => {
    try {
      const stored = await AsyncStorage.getItem(PROGRESS_KEY);
      if (stored) setGameProgress(JSON.parse(stored));
    } catch {}
    // Pull server progress and merge (server wins for newly unlocked levels)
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
              const combined = Array.from(new Set([...existing, ...levels]));
              merged[gameId] = combined;
            }
          }
          AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(merged));
          return merged;
        });
      }
    } catch {}
  };

  // Restore session from AsyncStorage on app start — no API call needed
  useEffect(() => {
    (async () => {
      try {
        const results = await AsyncStorage.multiGet([
          'accessToken', 
          USER_KEY, 
          COINS_KEY, 
          PROGRESS_KEY,
          AVATAR_KEY
        ]);
        const accessToken = results[0][1];
        const savedUser   = results[1][1];
        const storedCoins = results[2][1];
        const storedProg  = results[3][1];
        const storedImg   = results[4][1];

        if (storedCoins !== null) setCoins(Number(storedCoins));
        if (storedProg  !== null) setGameProgress(JSON.parse(storedProg));
        if (storedImg   !== null) setProfileImage(storedImg);

        if (accessToken && savedUser) {
          setUser(JSON.parse(savedUser));
          fetchCoins();
          fetchProgress(); // merge server progress on every authenticated app start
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

    // Support various token field names the backend may use
    const access  = data.accessToken  || data.token  || data.access_token;
    const refresh = data.refreshToken || data.refresh || data.refresh_token;
    if (access)  await AsyncStorage.setItem('accessToken',  access);
    if (refresh) await AsyncStorage.setItem('refreshToken', refresh);

    // Extract user object from login response (no separate /me call needed)
    const me = data.user ?? data.student ?? data.teacher ?? data.data ?? data;
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(me));
    setUser(me);

    const loginPts =
      me?.points ?? me?.total_points ?? me?.score ?? me?.coins ??
      data?.points ?? data?.total_points ?? data?.score ?? data?.coins ?? null;

    if (loginPts !== null) {
      await saveCoins(Number(loginPts));
    }

    // Restore profile image in case state was cleared by a navigation/remount
    const savedImg = await AsyncStorage.getItem(AVATAR_KEY);
    if (savedImg) setProfileImage(savedImg);

    fetchCoins();
    fetchProgress(); // syncs game progress from server on login
    return me;
  };

  const logout = async () => {
    // Keep PROGRESS_KEY and AVATAR_KEY — progress and profile pic belong to the user's device
    await AsyncStorage.multiRemove(['accessToken', 'refreshToken', USER_KEY]);
    setUser(null);
    setCoins(0);
  };

  const addCoins = (amount) => {
    setCoins((prev) => {
      const next = prev + amount;
      AsyncStorage.setItem(COINS_KEY, String(next));
      // Sync earned points to backend (fire-and-forget)
      gamificationApi.completeLesson({ points_earned: amount, source: 'game_activity' }).catch(() => {});
      return next;
    });
  };

  const unlockLevel = async (gameId, levelId) => {
    setGameProgress((prev) => {
      const current = prev[gameId] || [];
      if (current.includes(levelId)) return prev;
      const next = { ...prev, [gameId]: [...current, levelId] };
      AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
      // Sync progress to backend (fire-and-forget)
      progressApi.updateProgress({ game_progress: next }).catch(() => {});
      return next;
    });
  };

  const updateProfileImage = async (uri) => {
    setProfileImage(uri);
    if (uri) {
      await AsyncStorage.setItem(AVATAR_KEY, uri);
    } else {
      await AsyncStorage.removeItem(AVATAR_KEY);
    }
  };

  return (
    <AuthContext.Provider value={{ 
      user, loading, coins, gameProgress, profileImage,
      login, logout, setUser, 
      refreshCoins: fetchCoins, addCoins, unlockLevel, updateProfileImage
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
