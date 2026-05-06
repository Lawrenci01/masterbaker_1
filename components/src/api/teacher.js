// @ts-nocheck
import { get, post, put, del, postFormData } from './client';

// ──────────────────────────────────────────────────────────────────────────────
// TEACHER PROFILE & MANAGEMENT
// ──────────────────────────────────────────────────────────────────────────────

export const teacherApi = {
  getAll:       ()           => get('/api/teacher'),
  getById:      (id)         => get(`/api/teacher/${id}`),
  update:       (id, body)   => put(`/api/teacher/${id}`, body),
  delete:       (id)         => del(`/api/teacher/${id}`),
};

export const teacherStudentsApi = {
  getOverview:  (studentId)  => get(`/api/teacher/students/${studentId}/overview`),
  getGames:     (studentId)  => get(`/api/teacher/students/${studentId}/games`),
};

// ──────────────────────────────────────────────────────────────────────────────
// ACTIVITIES
// ──────────────────────────────────────────────────────────────────────────────

export const activitiesApi = {
  getAll:        ()                     => get('/api/teacher/activities'),
  getByPath:     (pathId)               => get(`/api/teacher/activities/path/${pathId}`),
  getById:       (activityId)           => get(`/api/teacher/activities/${activityId}`),
  create:        (body)                 => post('/api/teacher/activities', body),
  update:        (id, body)             => put(`/api/teacher/activities/${id}`, body),
  delete:        (id)                   => del(`/api/teacher/activities/${id}`),
};

// ──────────────────────────────────────────────────────────────────────────────
// VIDEOS
// ──────────────────────────────────────────────────────────────────────────────

export const videosApi = {
  addToActivity: (activityId, body)     => post(`/api/teacher/activities/${activityId}/videos`, body),
  delete:        (videoId)              => del(`/api/teacher/videos/${videoId}`),
};

// ──────────────────────────────────────────────────────────────────────────────
// CHECKPOINTS
// ──────────────────────────────────────────────────────────────────────────────

export const checkpointsApi = {
  getByActivity: (activityId)           => get(`/api/teacher/activities/${activityId}/checkpoints`),
  create:        (activityId, body)     => post(`/api/teacher/activities/${activityId}/checkpoints`, body),
  update:        (id, body)             => put(`/api/teacher/checkpoints/${id}`, body),
  delete:        (id)                   => del(`/api/teacher/checkpoints/${id}`),
};

// ──────────────────────────────────────────────────────────────────────────────
// QUESTIONS
// ──────────────────────────────────────────────────────────────────────────────

export const questionsApi = {
  create:  (checkpointId, body)         => post(`/api/teacher/checkpoints/${checkpointId}/questions`, body),
  delete:  (id)                         => del(`/api/teacher/questions/${id}`),
};

// ──────────────────────────────────────────────────────────────────────────────
// GAMES
// ──────────────────────────────────────────────────────────────────────────────

export const gamesApi = {
  getTypes:        ()                   => get('/api/teacher/game-types'),
  getAll:          ()                   => get('/api/teacher/games'),
  getByActivity:   (activityId)         => get(`/api/teacher/activities/${activityId}/games`),
  getById:         (gameId)             => get(`/api/teacher/games/${gameId}`),
  create:          (body)               => post('/api/teacher/games', body),
  update:          (id, body)           => put(`/api/teacher/games/${id}`, body),
  delete:          (id)                 => del(`/api/teacher/games/${id}`),
};

// ──────────────────────────────────────────────────────────────────────────────
// GAME ITEMS (Pick Ingredient)
// ──────────────────────────────────────────────────────────────────────────────

export const gameItemsApi = {
  getAll:   (gameId)                    => get(`/api/teacher/games/${gameId}/pick-ingredient`),
  create:   (gameId, body)              => post(`/api/teacher/games/${gameId}/pick-ingredient`, body),
  update:   (itemId, body)              => put(`/api/teacher/game-items/${itemId}`, body),
  delete:   (itemId)                    => del(`/api/teacher/game-items/${itemId}`),
};

// ──────────────────────────────────────────────────────────────────────────────
// SEQUENCE STEPS (Tag the Sequence)
// ──────────────────────────────────────────────────────────────────────────────

export const sequenceApi = {
  getAll:   (gameId)                    => get(`/api/teacher/games/${gameId}/sequence`),
  create:   (gameId, body)              => post(`/api/teacher/games/${gameId}/sequence`, body),
  update:   (stepId, body)              => put(`/api/teacher/sequence-steps/${stepId}`, body),
  delete:   (stepId)                    => del(`/api/teacher/sequence-steps/${stepId}`),
};

// ──────────────────────────────────────────────────────────────────────────────
// DIFFERENCES (Spot the Difference)
// ──────────────────────────────────────────────────────────────────────────────

export const differenceApi = {
  getGame:  (gameId)                    => get(`/api/teacher/games/${gameId}/difference`),
  create:   (gameId, body)              => post(`/api/teacher/games/${gameId}/difference`, body),
  deleteImage: (imageId)                => del(`/api/teacher/difference/images/${imageId}`),
  addSpot:  (imageId, body)             => post(`/api/teacher/difference/${imageId}/spots`, body),
  updateSpot: (spotId, body)            => put(`/api/teacher/difference/spots/${spotId}`, body),
  deleteSpot: (spotId)                  => del(`/api/teacher/difference/spots/${spotId}`),
};

// ──────────────────────────────────────────────────────────────────────────────
// UPLOADS
// ──────────────────────────────────────────────────────────────────────────────

export const uploadsApi = {
  uploadImage:           (formData)     => postFormData('/api/upload/image', formData),
  uploadGameItem:        (formData)     => postFormData('/api/upload/game-item', formData),
  uploadSequenceStep:    (formData)     => postFormData('/api/upload/sequence-step', formData),
  uploadDifference:      (formData)     => postFormData('/api/upload/difference', formData),
  uploadThumbnail:       (formData)     => postFormData('/api/upload/thumbnail', formData),
  uploadBulk:            (formData)     => postFormData('/api/upload/bulk', formData),
  uploadGameWithItems:   (formData)     => postFormData('/api/upload/game-with-items', formData),
  deleteImage:           (body)         => post('/api/upload/image-delete', body),
};

// ──────────────────────────────────────────────────────────────────────────────
// LEADERBOARD & GAMIFICATION
// ──────────────────────────────────────────────────────────────────────────────

export const leaderboardApi = {
  getAll:           ()                  => get('/api/teacher/leaderboard'),
  getByStudent:     (studentId)         => get(`/api/teacher/leaderboard/student/${studentId}`),
};

export const badgesApi = {
  getAll:           ()                  => get('/api/badges'),
  award:            (badgeId, studentId) => post(`/api/badges/${badgeId}/award/${studentId}`, {}),
};

export const achievementsApi = {
  getAll:           ()                  => get('/api/achievements'),
  unlock:           (achievementId, studentId) => post(`/api/achievements/${achievementId}/unlock/${studentId}`, {}),
};

// ──────────────────────────────────────────────────────────────────────────────
// STUDENT PROGRESS TRACKING
// ──────────────────────────────────────────────────────────────────────────────

export const progressTrackingApi = {
  getStudentProgress:    (studentId)    => get(`/api/progress/student/${studentId}`),
  getStudentLessons:     (studentId)    => get(`/api/progress/student/${studentId}/lessons`),
  getStudentCheckpoints: (studentId)    => get(`/api/progress/student/${studentId}/checkpoints`),
  getStudentGames:       (studentId)    => get(`/api/progress/student/${studentId}/games`),
};
