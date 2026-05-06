// @ts-nocheck
import { get, post } from './client';

export const progressApi = {
  getMyProgress:        ()            => get('/api/student/game-progress'),
  updateProgress:       (body)        => post('/api/student/game-progress', body),
  getStudentProgress:   (studentId)   => get(`/api/progress/student/${studentId}`),
};

export const gamificationApi = {
  getProgress:      (studentId)   => get(`/api/gamification/progress/${studentId}`),
  getLeaderboard:   ()            => get('/api/student/leaderboard?limit=50'),
  getPoints:        ()            => get('/api/student/points'),
  completeLesson:   (body)        => post('/api/student/video-complete', body),
  submitQuiz:       (body)        => post('/api/gamification/quiz/submit', body),
  submitRubric:     (body)        => post('/api/gamification/rubric/score', body),
};

export const badgesApi = {
  getAll:       ()                            => get('/api/badges'),
  getMine:      ()                            => get('/api/student/badges'),
  award:        (badgeId, studentId)          => post(`/api/badges/${badgeId}/award/${studentId}`, {}),
};

export const achievementsApi = {
  getAll:       ()                                    => get('/api/achievements'),
  getMine:      ()                                    => get('/api/student/achievements'),
  unlock:       (achievementId, studentId, title, desc) => post(`/api/student/achievements/${achievementId}/unlock/${studentId}`, { title: title ?? null, description: desc ?? null }),
};
