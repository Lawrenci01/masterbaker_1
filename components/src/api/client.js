// @ts-nocheck
import AsyncStorage from '@react-native-async-storage/async-storage';

export const BASE_URL = 'https://masterbaker-backend1.onrender.com';

// ── Core fetch wrapper ────────────────────────────────────────────────────────
const request = async (endpoint, options = {}, retry = true) => {
  const accessToken = await AsyncStorage.getItem('accessToken');

  const headers = {
    'Content-Type': 'application/json',
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${BASE_URL}${endpoint}`, { ...options, headers });

  // Token expired — try refresh once
  if (res.status === 401 && retry) {
    const refreshed = await attemptRefresh();
    if (refreshed) return request(endpoint, options, false);
    // Refresh failed — caller should redirect to login
    throw new Error('SESSION_EXPIRED');
  }

  const contentType = res.headers.get('content-type');
  let data;
  if (contentType && contentType.includes('application/json')) {
    data = await res.json();
  } else {
    data = { message: await res.text() || 'Server Error' };
  }

  if (!res.ok) throw new Error(data.message || `Error ${res.status}: ${res.statusText}`);
  return data;
};

// ── Attempt silent token refresh ──────────────────────────────────────────────
const attemptRefresh = async () => {
  try {
    const refreshToken = await AsyncStorage.getItem('refreshToken');
    if (!refreshToken) return false;

    const res = await fetch(`${BASE_URL}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (!res.ok) return false;
    const data = await res.json();

    await AsyncStorage.setItem('accessToken', data.accessToken);
    if (data.refreshToken) await AsyncStorage.setItem('refreshToken', data.refreshToken);
    return true;
  } catch {
    return false;
  }
};

export const get  = (endpoint)         => request(endpoint, { method: 'GET' });
export const post = (endpoint, body)   => request(endpoint, { method: 'POST',  body: JSON.stringify(body) });
export const put  = (endpoint, body)   => request(endpoint, { method: 'PUT',   body: JSON.stringify(body) });
export const del  = (endpoint)         => request(endpoint, { method: 'DELETE' });

// Multipart upload — does NOT set Content-Type so fetch can include the boundary automatically
export const postFormData = async (endpoint, formData, retry = true) => {
  const accessToken = await AsyncStorage.getItem('accessToken');
  const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  const res = await fetch(`${BASE_URL}${endpoint}`, { method: 'POST', headers, body: formData });
  if (res.status === 401 && retry) {
    const refreshed = await attemptRefresh();
    if (refreshed) return postFormData(endpoint, formData, false);
    throw new Error('SESSION_EXPIRED');
  }
  const contentType = res.headers.get('content-type');
  let data;
  if (contentType && contentType.includes('application/json')) {
    data = await res.json();
  } else {
    data = { message: await res.text() || 'Server Error' };
  }

  if (!res.ok) throw new Error(data.message || `Error ${res.status}: ${res.statusText}`);
  return data;
};
