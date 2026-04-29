// @ts-nocheck
import { get, post } from './client';

export const studentApi = {
  getActivitiesByPath: (pathId)               => get(`/api/student/activities/path/${pathId}`),
  getActivity:         (activityId)            => get(`/api/student/activities/${activityId}`),
  getVideos:           (activityId)            => get(`/api/student/activities/${activityId}/videos`),
  getCheckpoints:      (activityId)            => get(`/api/student/activities/${activityId}/checkpoints`),
  getLearn:            (activityId)            => get(`/api/student/activities/${activityId}/learn`),
  getNextQuestion:     (activityId)            => get(`/api/student/activities/${activityId}/next-question`),
  submitCheckpoint:    (checkpointId, body)    => post(`/api/student/checkpoints/${checkpointId}/submit`, body),
  endActivity:         (activityId)            => post(`/api/student/activities/${activityId}/end`),
};
