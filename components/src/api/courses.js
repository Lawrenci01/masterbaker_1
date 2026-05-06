// @ts-nocheck
import { get, post } from './client';

export const coursesApi = {
  getAll:           ()                       => get('/api/courses'),
  getById:          (id)                     => get(`/api/courses/${id}`),
  getLessons:       (courseId)               => get(`/api/courses/${courseId}/lessons`),
};

export const lessonsApi = {
  getById:          (id)                     => get(`/api/lessons/${id}`),
  getActivities:    (lessonId)               => get(`/api/lessons/${lessonId}/activities`),
};

export const activitiesApi = {
  getQuizzes:       (activityId)             => get(`/api/activities/${activityId}/quizzes`),
  submitAnswer:     (quizId, answer)         => post(`/api/activities/quizzes/${quizId}/answer`, { user_answer: answer }),
};
