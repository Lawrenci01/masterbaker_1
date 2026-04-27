// @ts-nocheck
import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi } from '../api/auth';
import { gamificationApi } from '../api/progress';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [coins, setCoins] = useState(0);

  const fetchCoins = async () => {
    try {
      const g = await gamificationApi.getPoints();
      setCoins(g?.points ?? g?.total_points ?? g?.score ?? 0);
    } catch { /* keep 0 */ }
  };

  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem('accessToken');
        if (token) {
          const raw = await authApi.me();
          const me  = raw?.user ?? raw;
          setUser(me);
          fetchCoins();
        }
      } catch {
        await AsyncStorage.multiRemove(['accessToken', 'refreshToken']);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email, password) => {
    const data = await authApi.login(email, password);
    const access  = data.accessToken  || data.token;
    const refresh = data.refreshToken || data.refresh;
    if (access)  await AsyncStorage.setItem('accessToken',  access);
    if (refresh) await AsyncStorage.setItem('refreshToken', refresh);

    const raw = await authApi.me();
    const me = raw?.user ?? raw;
    setUser(me);
    fetchCoins();
    return me;
  };

  const logout = async () => {
    await AsyncStorage.multiRemove(['accessToken', 'refreshToken']);
    setUser(null);
    setCoins(0);
  };

  return (
    <AuthContext.Provider value={{ user, loading, coins, login, logout, setUser, refreshCoins: fetchCoins }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
