// @ts-nocheck
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ActivityIndicator,
  Image,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Video, ResizeMode } from 'expo-av';
import { colors, spacing, radius } from '../../components/src/theme';
import { studentApi } from '../../components/src/api/student';
import { gamificationApi } from '../../components/src/api/progress';
import { useAuth } from '../../components/src/context/AuthContext';

const IMG = {
  coin:  require('../../assets/images/coin.png'),
  baker: require('../../assets/images/baker.png'),
};

// ─── Response parsers ────────────────────────────────────────────────────────
const mapType = (t = '') => {
  const s = t.toLowerCase();
  if (s.includes('true') || s.includes('false') || s === 'true_false') return 'true_false';
  if (s.includes('multiple') || s.includes('choice'))                   return 'multiple_choice';
  if (s.includes('fill') || s.includes('blank'))                        return 'fill_blank';
  if (s.includes('match'))                                               return 'matching';
  return 'multiple_choice';
};

// GET /api/student/activities/:id/learn  (returns video + checkpoints + questions)
const parseLean = (data) => {
  const raw = data?.data ?? data;

  // ── Video URL ──────────────────────────────────────────
  let videoUrl = raw?.video_url ?? raw?.video_link ?? raw?.url ?? raw?.link ?? null;
  if (!videoUrl) {
    // nested { video: { url | video_url | link } }
    const vObj = raw?.video;
    if (vObj && typeof vObj === 'object') {
      videoUrl = vObj.url ?? vObj.video_url ?? vObj.video_link ?? vObj.link ?? null;
    }
  }
  if (!videoUrl) {
    // { videos: [ { url | video_url | ... } ] }
    const vArr = Array.isArray(raw?.videos) ? raw.videos : null;
    if (vArr?.length) {
      const v = vArr[0];
      videoUrl = v.url ?? v.video_url ?? v.video_link ?? v.link ?? null;
    }
  }

  const title = raw?.title ?? raw?.activity_name ?? raw?.name ?? raw?.lesson_title ?? 'Lesson';

  // ── Checkpoints / questions ───────────────────────────
  const cpList =
    (Array.isArray(raw?.checkpoints)    ? raw.checkpoints    : null) ??
    (Array.isArray(raw?.questions)       ? raw.questions       : null) ??
    (Array.isArray(raw?.data?.checkpoints) ? raw.data.checkpoints : null) ??
    (Array.isArray(raw)                  ? raw                : []);

  const checkpoints = cpList.map((cp, i) => ({
    id:        cp.id ?? cp.checkpoint_id ?? cp.quiz_id ?? i,
    timestamp: cp.timestamp ?? cp.time ?? cp.checkpoint_time ?? cp.stop_time ?? (i + 1) * 30,
    type:      mapType(cp.type ?? cp.question_type ?? ''),
    title:     cp.title ?? `Checkpoint #${i + 1}`,
    question:  cp.question ?? cp.question_text ?? '',
    answer:    cp.correct_answer ?? cp.answer ?? '',
    choices:   cp.choices ?? cp.options ?? null,
    pairs:     cp.pairs ?? null,
  }));

  console.log('[parseLean] videoUrl:', videoUrl, '| checkpoints:', checkpoints.length);
  return { videoUrl, title, checkpoints };
};

// Kept for backwards-compat if called directly
const parseCheckpoints = (data) => {
  const list = Array.isArray(data) ? data : (data?.data ?? data?.checkpoints ?? data?.questions ?? []);
  return list.map((cp, i) => ({
    id:        cp.id ?? cp.checkpoint_id ?? cp.quiz_id ?? i,
    timestamp: cp.timestamp ?? cp.time ?? cp.checkpoint_time ?? cp.stop_time ?? (i + 1) * 30,
    type:      mapType(cp.type ?? cp.question_type ?? ''),
    title:     cp.title ?? `Checkpoint #${i + 1}`,
    question:  cp.question ?? cp.question_text ?? '',
    answer:    cp.correct_answer ?? cp.answer ?? '',
    choices:   cp.choices ?? cp.options ?? null,
    pairs:     cp.pairs ?? null,
  }));
};

const checkLocal = (cp, answer) => {
  if (cp.type === 'matching')   return true;
  if (cp.type === 'true_false') return String(answer).toLowerCase() === String(cp.answer).toLowerCase();
  return String(answer).trim().toLowerCase() === String(cp.answer ?? '').toLowerCase();
};

// ─── Question Components ─────────────────────────────────────────────────────
// Each auto-calls onAnswer after a brief feedback delay — no "must be correct" gate.

function MultipleChoice({ checkpoint, onAnswer }) {
  const [selected, setSelected] = useState(null);
  const norm = (s) => String(s ?? '').trim().toLowerCase();
  const choices = checkpoint.choices ?? [];
  const correctIdx = choices.findIndex(c => norm(c) === norm(checkpoint.answer));

  const handle = (choice, i) => {
    if (selected !== null) return;
    setSelected(i);
    setTimeout(() => onAnswer(choice), 900);
  };

  return (
    <View>
      <Text style={styles.questionText}>{checkpoint.question}</Text>
      <View style={styles.choiceGrid}>
        {choices.map((c, i) => {
          const revealed = selected !== null;
          return (
            <TouchableOpacity
              key={i}
              style={[
                styles.choiceBtn,
                revealed && i === correctIdx          && styles.choiceCorrect,
                revealed && selected === i && i !== correctIdx && styles.choiceWrong,
              ]}
              onPress={() => handle(c, i)}
              disabled={selected !== null}
            >
              <Text style={styles.choiceText}>{c}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function TrueFalse({ checkpoint, onAnswer }) {
  const [selected, setSelected] = useState(null);
  const correctStr = String(checkpoint.answer ?? '').toLowerCase();

  const handle = (val) => {
    setSelected(val);
    setTimeout(() => onAnswer(val ? 'true' : 'false'), 700);
  };

  return (
    <View>
      <Text style={styles.questionText}>{checkpoint.question}</Text>
      <View style={styles.tfRow}>
        {[true, false].map((val) => {
          const str     = val ? 'true' : 'false';
          const correct = str === correctStr;
          return (
            <TouchableOpacity
              key={str}
              style={[
                styles.tfBtn,
                selected === val && (correct ? styles.choiceCorrect : styles.choiceWrong),
              ]}
              onPress={() => handle(val)}
              disabled={selected !== null}
            >
              <Text style={styles.tfText}>{val ? 'True' : 'False'}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function FillBlank({ checkpoint, onAnswer }) {
  const [text,      setText]      = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [feedback,  setFeedback]  = useState(null);

  const handle = () => {
    if (!text.trim() || submitted) return;
    const correct    = String(checkpoint.answer ?? '').trim().toLowerCase();
    const isCorrect  = text.trim().toLowerCase() === correct;
    setSubmitted(true);
    setFeedback(isCorrect ? 'correct' : 'wrong');
    setTimeout(() => onAnswer(text.trim()), 900);
  };

  return (
    <View>
      <Text style={styles.questionText}>{checkpoint.question}</Text>
      <TextInput
        style={[
          styles.fillInput,
          feedback === 'correct' && { borderColor: colors.success, backgroundColor: '#E8F8F0' },
          feedback === 'wrong'   && { borderColor: colors.error,   backgroundColor: '#FEF2F2' },
        ]}
        value={text}
        onChangeText={setText}
        placeholder="Type your answer…"
        placeholderTextColor={colors.textMuted}
        returnKeyType="done"
        onSubmitEditing={handle}
        editable={!submitted}
      />
      {feedback && (
        <Text style={[styles.feedbackText, { color: feedback === 'correct' ? colors.success : colors.error }]}>
          {feedback === 'correct' ? '✓ Correct!' : `✗ Answer: ${checkpoint.answer}`}
        </Text>
      )}
      <TouchableOpacity
        style={[styles.submitBtn, submitted && { opacity: 0.5 }]}
        onPress={handle}
        disabled={submitted}
      >
        <Text style={styles.submitText}>Submit</Text>
      </TouchableOpacity>
    </View>
  );
}

function Matching({ checkpoint, onAnswer }) {
  const pairs = checkpoint.pairs ?? [];
  const [rightOrder]    = useState(() => [...pairs.map(p => p.right)].sort(() => Math.random() - 0.5));
  const [matches,       setMatches]       = useState({});
  const [selectedLeft,  setSelectedLeft]  = useState(null);
  const matchedRights = new Set(Object.values(matches));

  const handleLeft = (i) => {
    if (matches[i] !== undefined) return;
    setSelectedLeft(prev => prev === i ? null : i);
  };

  const handleRight = (r) => {
    if (selectedLeft === null || matchedRights.has(r)) return;
    const updated = { ...matches, [selectedLeft]: r };
    setMatches(updated);
    setSelectedLeft(null);
    if (Object.keys(updated).length === pairs.length) setTimeout(() => onAnswer('matched'), 400);
  };

  return (
    <View>
      <Text style={styles.questionText}>Match each item.</Text>
      <View style={styles.matchContainer}>
        <View style={styles.matchCol}>
          {pairs.map((p, i) => (
            <TouchableOpacity
              key={i}
              style={[
                styles.matchItem,
                selectedLeft === i       && styles.matchSelected,
                matches[i] !== undefined && styles.matchMatched,
              ]}
              onPress={() => handleLeft(i)}
              disabled={matches[i] !== undefined}
            >
              <Text style={styles.matchText}>{p.left}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.matchCol}>
          {rightOrder.map((r, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.matchItem, matchedRights.has(r) && styles.matchMatched]}
              onPress={() => handleRight(r)}
              disabled={matchedRights.has(r)}
            >
              <Text style={styles.matchText}>{r}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

// ─── Result Screen ────────────────────────────────────────────────────────────
function ResultScreen({ score, total, coins, user, onRetry, onHome }) {
  const raw  = user?.name ?? user?.firstname ?? user?.firstName ?? '';
  const name = (!raw || raw.toLowerCase() === 'null' || raw.toLowerCase() === 'undefined')
    ? 'Chef'
    : raw.split(' ')[0];
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.headerBtn} 
          onPress={onHome}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={28} color={colors.brandDark} />
        </TouchableOpacity>
        <Text style={styles.brand}>MasterBaker</Text>
        <View style={styles.headerBtn} />
      </View>

      <View style={styles.resultWrapper}>
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>Result</Text>
          <View style={styles.resultCircle}>
            <Text style={styles.resultScore}>{score}/{total}</Text>
          </View>
          <View style={styles.pointsBox}>
            <Text style={styles.pointsText}>Points Earned: {score * 20}</Text>
          </View>
          <TouchableOpacity style={styles.retryBtn} onPress={onRetry}>
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.homeBtn} onPress={onHome}>
            <Text style={styles.homeText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.resultBar}>
        <View style={styles.coinBadge}>
          <Image source={IMG.coin} style={styles.coinImg} />
          <Text style={styles.coinText}>{coins}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>{name}</Text>
          <View style={styles.avatarCircle}>
            <Image source={IMG.baker} style={styles.avatarImg} resizeMode="contain" />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function VideoLessonScreen() {
  const router = useRouter();
  const { user, coins, addCoins } = useAuth();
  const { activityId, courseId, path } = useLocalSearchParams();

  const [loading,     setLoading]     = useState(true);
  const [title,       setTitle]       = useState('');
  const [videoUrl,    setVideoUrl]    = useState(null);
  const [checkpoints, setCheckpoints] = useState([]);
  const [activeCpIdx, setActiveCpIdx] = useState(null);
  const [answeredIds, setAnsweredIds] = useState([]);
  const [score,       setScore]       = useState(0);
  const [showResult,  setShowResult]  = useState(false);

  const videoRef       = useRef(null);
  const scoreRef       = useRef(0);
  const shownRef       = useRef(new Set());   // checkpoint IDs already triggered
  const checkpointsRef = useRef([]);          // stable ref for the playback callback

  useEffect(() => { checkpointsRef.current = checkpoints; }, [checkpoints]);

  useEffect(() => { loadActivity(); }, [activityId, courseId]);

  const loadActivity = async () => {
    const fallbackTitle = path === 'cake' ? 'Cakes | Basic with Babish' : 'Pies | Basic with Babish';
    let id = activityId ?? courseId;

    try {
      // If no direct activity/course ID, resolve via path → activities list
      if (!id && path) {
        const pathId = path === 'cake' ? 1 : 2;
        const pathData = await studentApi.getActivitiesByPath(pathId);
        console.log('[loadActivity] pathData:', JSON.stringify(pathData));

        // Unwrap common envelope shapes and grab the first activity
        const list = Array.isArray(pathData)
          ? pathData
          : (pathData?.data ?? pathData?.activities ?? pathData?.data?.activities ?? []);
        const first = Array.isArray(list) ? list[0] : null;
        id = first?.activity_id ?? first?.id ?? null;
        console.log('[loadActivity] resolved activityId:', id);
      }

      if (!id) {
        setTitle(fallbackTitle);
        setLoading(false);
        return;
      }

      // /learn returns video + checkpoints + questions in one call
      const learnData = await studentApi.getLearn(id);
      console.log('[loadActivity] learnData:', JSON.stringify(learnData));

      const { videoUrl: url, title: t, checkpoints: cps } = parseLean(learnData);

      setTitle(t || fallbackTitle);
      setVideoUrl(url);
      setCheckpoints(cps);
      checkpointsRef.current = cps;
    } catch (err) {
      console.log('[loadActivity] error:', err?.message);
      setTitle(fallbackTitle);
    } finally {
      setLoading(false);
    }
  };

  // Runs on every playback tick — reads from refs so the callback never goes stale
  const onPlaybackStatusUpdate = useCallback((status) => {
    if (!status.isLoaded) return;

    if (status.didJustFinish) {
      finishLesson();
      return;
    }

    if (!status.isPlaying) return;

    const posSec = status.positionMillis / 1000;
    const cps    = checkpointsRef.current;

    for (let i = 0; i < cps.length; i++) {
      const cp = cps[i];
      if (!shownRef.current.has(cp.id) && posSec >= cp.timestamp) {
        shownRef.current.add(cp.id);
        videoRef.current?.pauseAsync();
        setActiveCpIdx(i);
        break; // show one checkpoint at a time
      }
    }
  }, []);

  // Called by each question component after the student picks an answer
  const handleAnswer = (answerStr) => {
    const cp = checkpoints[activeCpIdx];
    if (checkLocal(cp, answerStr)) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
    }
    setAnsweredIds(prev => [...prev, cp.id]);

    // Brief pause so the user sees their feedback, then resume
    setTimeout(() => {
      setActiveCpIdx(null);
      videoRef.current?.playAsync();
    }, 500);
  };

  const finishLesson = async () => {
    try {
      await gamificationApi.completeLesson({
        lessonId:         activityId,
        score:            scoreRef.current,
        completionStatus: 'completed',
      });
    } catch {}
    addCoins?.(scoreRef.current * 10);
    setShowResult(true);
  };

  const handleRetry = () => {
    scoreRef.current = 0;
    shownRef.current = new Set();
    setScore(0);
    setAnsweredIds([]);
    setActiveCpIdx(null);
    setShowResult(false);
    videoRef.current?.setPositionAsync(0);
    setTimeout(() => videoRef.current?.playAsync(), 200);
  };

  const renderQuestion = (cp) => {
    const props = { key: cp.id, checkpoint: cp, onAnswer: handleAnswer };
    switch (cp.type) {
      case 'multiple_choice':
        return cp.choices?.length
          ? <MultipleChoice {...props} />
          : <FillBlank      {...props} />;
      case 'true_false': return <TrueFalse {...props} />;
      case 'fill_blank': return <FillBlank {...props} />;
      case 'matching':   return <Matching  {...props} />;
      default:           return <FillBlank {...props} />;
    }
  };

  if (showResult) {
    return (
      <ResultScreen
        score={score}
        total={checkpoints.length}
        coins={coins}
        user={user}
        onRetry={handleRetry}
        onHome={() => router.replace('/dashboard')}
      />
    );
  }

  const activeCp = activeCpIdx !== null ? checkpoints[activeCpIdx] : null;
  const progress = checkpoints.length > 0 ? answeredIds.length / checkpoints.length : 0;

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => router.back()} 
          style={styles.headerBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={28} color={colors.brandDark} />
        </TouchableOpacity>
        <Text style={styles.brand}>MasterBaker</Text>
        <View style={styles.headerBtn} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.brand} />
          <Text style={styles.loadingText}>Loading lesson…</Text>
        </View>
      ) : (
        <>
          <Text style={styles.lessonTitle} numberOfLines={2}>{title}</Text>

          {/* ── Video Player ─────────────────────────────── */}
          {videoUrl ? (
            <Video
              ref={videoRef}
              source={{ uri: videoUrl }}
              style={styles.video}
              useNativeControls
              resizeMode={ResizeMode.CONTAIN}
              onPlaybackStatusUpdate={onPlaybackStatusUpdate}
            />
          ) : (
            <View style={styles.videoPlaceholder}>
              <Ionicons name="videocam-off-outline" size={44} color="#666" />
              <Text style={styles.placeholderText}>No video available</Text>
            </View>
          )}

          {/* ── Checkpoint progress dots ──────────────────── */}
          {checkpoints.length > 0 && (
            <View style={styles.dotsRow}>
              {checkpoints.map((cp, i) => (
                <View
                  key={cp.id}
                  style={[
                    styles.dot,
                    answeredIds.includes(cp.id) && styles.dotDone,
                    i === activeCpIdx           && styles.dotActive,
                  ]}
                />
              ))}
            </View>
          )}

          {/* ── Progress bar ──────────────────────────────── */}
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          {checkpoints.length > 0 && (
            <Text style={styles.progressLabel}>
              {answeredIds.length} / {checkpoints.length} checkpoints
            </Text>
          )}
        </>
      )}

      {/* ── Checkpoint Modal ──────────────────────────────── */}
      <Modal visible={activeCp !== null} transparent animationType="slide">
        <View style={styles.overlay}>
          <View style={styles.modalCard}>

            <View style={styles.modalHeader}>
              <View style={styles.pauseBadge}>
                <Ionicons name="pause-circle" size={16} color={colors.brand} />
                <Text style={styles.pauseLabel}>Video Paused</Text>
              </View>
              <Text style={styles.cpTitle}>{activeCp?.title}</Text>
              <Text style={styles.cpHint}>Answer to continue watching</Text>
            </View>

            {activeCp && renderQuestion(activeCp)}

          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  headerBtn: { width: 36, alignItems: 'center' },
  brand: { fontSize: 18, fontWeight: '800', fontStyle: 'italic', color: colors.brandDark, fontFamily: 'serif' },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 14, color: colors.textMuted, fontWeight: '600' },

  lessonTitle: {
    fontSize: 15, fontWeight: '700', color: colors.text,
    paddingHorizontal: spacing.md, paddingTop: 12, paddingBottom: 8,
  },

  video: { width: '100%', height: 230 },
  videoPlaceholder: {
    width: '100%', height: 230, backgroundColor: '#111',
    justifyContent: 'center', alignItems: 'center', gap: 10,
  },
  placeholderText: { color: '#888', fontSize: 14 },

  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.border },
  dotDone:   { backgroundColor: colors.success },
  dotActive: { backgroundColor: colors.brand, transform: [{ scale: 1.4 }] },

  progressTrack: {
    height: 5, backgroundColor: colors.border,
    marginHorizontal: spacing.md, borderRadius: 3, overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.brand, borderRadius: 3 },
  progressLabel: {
    textAlign: 'center', marginTop: 6,
    fontSize: 11, color: colors.textMuted, fontWeight: '600',
  },

  // ── Modal ─────────────────────────────────────────────
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: spacing.lg, paddingBottom: 36, gap: 16,
  },
  modalHeader: { gap: 4 },
  pauseBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: colors.brandLight, borderRadius: radius.full,
    paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1, borderColor: colors.border, marginBottom: 4,
  },
  pauseLabel: { fontSize: 12, fontWeight: '700', color: colors.brand },
  cpTitle:    { fontSize: 16, fontWeight: '800', color: colors.text },
  cpHint:     { fontSize: 12, color: colors.textMuted },

  // ── Questions ─────────────────────────────────────────
  questionText: { fontSize: 15, fontWeight: '600', color: colors.text, lineHeight: 22, marginBottom: 16 },

  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choiceBtn: {
    width: '47%', paddingVertical: 16, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg, alignItems: 'center',
  },
  choiceCorrect: { backgroundColor: '#E8F8F0', borderColor: colors.success },
  choiceWrong:   { backgroundColor: '#FEF2F2', borderColor: colors.error },
  choiceText: { fontSize: 13, fontWeight: '600', color: colors.brandDark, textAlign: 'center' },

  tfRow: { flexDirection: 'row', gap: 12 },
  tfBtn: {
    flex: 1, paddingVertical: 18, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg, alignItems: 'center',
  },
  tfText: { fontSize: 17, fontWeight: '700', color: colors.brandDark },

  fillInput: {
    borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: 14, paddingVertical: 14, fontSize: 15,
    color: colors.text, backgroundColor: colors.inputBg, marginBottom: 10,
  },
  feedbackText: { textAlign: 'center', fontWeight: '700', fontSize: 13, marginBottom: 8 },
  submitBtn: { backgroundColor: colors.brand, borderRadius: radius.full, paddingVertical: 14, alignItems: 'center' },
  submitText: { color: colors.white, fontWeight: '700', fontSize: 15 },

  matchContainer: { flexDirection: 'row', gap: 8 },
  matchCol: { flex: 1, gap: 8 },
  matchItem: {
    backgroundColor: colors.inputBg, borderWidth: 1.5, borderColor: colors.border,
    borderRadius: radius.md, padding: 10, minHeight: 52, justifyContent: 'center',
  },
  matchSelected: { borderColor: colors.brand, backgroundColor: colors.brandLight },
  matchMatched:  { borderColor: colors.success, backgroundColor: '#E8F8F0' },
  matchText: { fontSize: 11, color: colors.text, lineHeight: 15, textAlign: 'center' },

  // ── Result ────────────────────────────────────────────
  resultWrapper: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.md },
  resultCard: {
    backgroundColor: colors.white, borderRadius: radius.xl,
    borderWidth: 1.5, borderColor: colors.border,
    padding: spacing.lg, alignItems: 'center',
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08, shadowRadius: 10, elevation: 4,
  },
  resultTitle:  { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 24 },
  resultCircle: {
    width: 130, height: 130, borderRadius: 65, backgroundColor: colors.brandDark,
    justifyContent: 'center', alignItems: 'center', marginBottom: 24,
  },
  resultScore: { fontSize: 38, fontWeight: '900', color: colors.white },
  pointsBox: {
    width: '100%', backgroundColor: '#EDE8E2', borderRadius: radius.lg,
    paddingVertical: 22, alignItems: 'center', marginBottom: 20,
  },
  pointsText: { fontSize: 16, fontWeight: '700', color: colors.brand },
  retryBtn: {
    width: '100%', backgroundColor: colors.brandLight, borderRadius: radius.lg,
    paddingVertical: 14, alignItems: 'center', marginBottom: 10,
    borderWidth: 1.5, borderColor: colors.border,
  },
  retryText: { color: colors.brandDark, fontWeight: '700', fontSize: 15 },
  homeBtn: {
    width: '100%', backgroundColor: colors.brandDark, borderRadius: radius.lg,
    paddingVertical: 14, alignItems: 'center',
  },
  homeText: { color: colors.white, fontWeight: '800', fontSize: 15 },
  resultBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: spacing.md, paddingVertical: 12,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  coinBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.brandLight, borderRadius: radius.full,
    paddingHorizontal: 12, paddingVertical: 6, gap: 4,
    borderWidth: 1, borderColor: colors.border,
  },
  coinImg:  { width: 18, height: 18 },
  coinText: { fontSize: 14, fontWeight: '700', color: colors.brandDark },
  avatarCircle: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brandLight,
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
    borderWidth: 1, borderColor: colors.border,
  },
  avatarImg: { width: '80%', height: '80%' },
});
