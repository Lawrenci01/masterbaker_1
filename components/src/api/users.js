// @ts-nocheck
import { get, put } from './client';

export const usersApi = {
  getAll:        ()    => get('/api/users'),
  getById:       (id)  => get(`/api/users/${id}`),
  updateProfile: (body)=> put('/api/users/me', body),
};
