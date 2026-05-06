// @ts-nocheck
import { get, put, postFormData } from './client';

export const usersApi = {
  getAll:        ()         => get('/api/users'),
  getById:       (id)       => get(`/api/users/${id}`),
  getMe:         ()         => get('/api/student/profile'),
  updateProfile: (body)     => put('/api/users/me', body),
  uploadAvatar:  (formData) => postFormData('/api/upload/avatar', formData),
};
