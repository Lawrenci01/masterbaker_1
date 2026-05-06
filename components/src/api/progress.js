// @ts-nocheck
import { get, post } from './client';

export const progressApi = {
  getMyProgress:        ()            => get('/api/student/game-progress'),
  updateProgress:       (body)        => post('/api/student/game-progress', body),
  getStudentProgress:   (studentId)   => get(`/api/progress/student/${studentId}`),
};

export const gamificationApi = {
  getProgress:      (studentId)   => get(`/api/gamification/progress/${studentId}`),
  getLeaderboard:   ()            => get('/api/gamification/leaderboard?limit=50'),
  getPoints:        ()            => get('/api/student/points'),
  completeLesson:   (body)        => post('/api/gamification/lesson/complete', body),
  submitQuiz:       (body)        => post('/api/gamification/quiz/submit', body),
  submitRubric:     (body)        => post('/api/gamification/rubric/score', body),
};

export const badgesApi = {
  getAll:       ()                            => get('/api/badges'),
  getMine:      ()                            => get('/api/badges/me'),
  award:        (badgeId, studentId)          => post(`/api/badges/${badgeId}/award/${studentId}`, {}),
};

export const achievementsApi = {
  getAll:       ()                                    => get('/api/achievements'),
  getMine:      ()                                    => get('/api/student/achievements'),
  unlock:       (achievementId, studentId)            => post(`/api/student/achievements/${achievementId}/unlock/${studentId}`, {}),
};
