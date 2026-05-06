// @ts-nocheck
import { get, post } from './client';

export const studentApi = {
  // Game result submission
  submitGameResult: (body) => post('/api/student/game-sessions', body),

  addPoints:           (body)               => post('/api/student/points', body),
  getGameDashboard:    ()                   => get('/api/student/game-dashboard'),
  getActivitiesByPath: (pathId)             => get(`/api/student/activities/path/${pathId}`),
  getActivity:         (activityId)         => get(`/api/student/activities/${activityId}`),
  getLeaderboard:      ()                   => get('/api/student/leaderboard'),
  getVideos:           (activityId)         => get(`/api/student/activities/${activityId}/videos`),
  getCheckpoints:      (activityId)         => get(`/api/student/activities/${activityId}/checkpoints`),
  getLearn:            (activityId)         => get(`/api/student/activities/${activityId}/learn`),
  getNextQuestion:     (activityId)         => get(`/api/student/activities/${activityId}/next-question`),
  submitCheckpoint:    (checkpointId, body) => post(`/api/student/checkpoints/${checkpointId}/submit`, body),
  endActivity:         (activityId, body)   => post(`/api/student/activities/${activityId}/end`, body),
};
