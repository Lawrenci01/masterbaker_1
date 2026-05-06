// @ts-nocheck
import { get, put, postFormData } from './client';

export const usersApi = {
  getAll:        ()         => get('/api/users'),
  getById:       (id)       => get(`/api/users/${id}`),
  getMe:         ()         => get('/api/users/me'),
  updateProfile: (body)     => put('/api/users/me', body),
  uploadAvatar:  (formData) => postFormData('/api/users/me/avatar', formData),
};
