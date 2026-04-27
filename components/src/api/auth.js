// @ts-nocheck
import { post, get } from './client';

export const authApi = {
  login:         (email, password)       => post('/api/auth/login',           { email, password }),
  register:      (payload)               => post('/api/auth/register',         payload),
  refresh:       (refreshToken)          => post('/api/auth/refresh',          { refreshToken }),
  me:            ()                      => get('/api/auth/me'),
  forgotPassword:(email)                 => post('/api/auth/forgot-password',  { email }),
  resetPassword: (token, new_password)   => post('/api/auth/reset-password',   { token, new_password }),
};
