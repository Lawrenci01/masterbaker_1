// @ts-nocheck
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { colors, spacing, radius } from '../../components/src/theme';
import { coursesApi, lessonsApi, activitiesApi } from '../../components/src/api/courses';
import { progressApi, gamificationApi } from '../../components/src/api/progress';
import { useAuth } from '../../components/src/context/AuthContext';

// ─── Hardcoded fallbacks ────────────────────────────────────────────────────
const FALLBACK_LESSON = { title: 'Pies | Basic with Babish', duration: '11:18', current: '5:24', pct: 0.46 };

const FALLBACK_CHECKPOINTS = [
  {
    id: 1, quiz_id: null, type: 'multiple_choice',
    title: 'Checkpoint #1', question: 'How many minutes to cook a pie?',
    choices: ['30 Minutes', '50 Minutes', '35 Minutes', '45 Minutes'], answer: '50 Minutes',
  },
  {
    id: 2, quiz_id: null, type: 'true_false',
    title: 'Checkpoint #2', question: 'All pies must be baked in an oven.',
    answer: 'true',
  },
  {
    id: 3, quiz_id: null, type: 'fill_blank',
    title: 'Checkpoint #3', question: 'The exact temperature to bake the pie is ___.',
    answer: '375',
  },
  {
    id: 4, quiz_id: null, type: 'matching',
    title: 'Matching Type Question',
    pairs: [
      { left: 'In 50 minutes, the pie is...', right: 'ready to be served' },
      { left: 'The main ingredient of an apple pie is...', right: 'apples mixed with cinnamon' },
      { left: 'The tablespoon of sugar is used to...', right: 'add sweetness to the filling' },
      { left: 'The crust of the pie should be...', right: 'golden brown and crispy' },
    ],
    answer: 'matched',
  },
];

// ─── Helpers ────────────────────────────────────────────────────────────────
const toArr = (r) => (Array.isArray(r) ? r : (r?.data ?? r?.results ?? r?.lessons ?? r?.activities ?? r?.quizzes ?? []));

const mapType = (t = '') => {
  const s = t.toLowerCase();
  if (s.includes('true') || s.includes('false') || s === 'true_false') return 'true_false';
  if (s.includes('multiple') || s.includes('choice'))                   return 'multiple_choice';
  if (s.includes('fill') || s.includes('blank'))                        return 'fill_blank';
  if (s.includes('match'))                                               return 'matching';
  return 'fill_blank';
};

const checkLocal = (cp, answer) => {
  if (cp.type === 'matching') return true; // local matching always passes for now
  if (cp.type === 'true_false') return answer === cp.answer;
  return answer.trim().toLowerCase() === String(cp.answer ?? '').toLowerCase();
};

// ─── Header ─────────────────────────────────────────────────────────────────
function LessonHeader({ onBack }) {
  return (
    <View style={styles.header}>
      <TouchableOpacity onPress={onBack} style={styles.headerBtn}>
        <Text style={styles.headerIcon}>←</Text>
      </TouchableOpacity>
      <Text style={styles.brand}>MasterBakes</Text>
      <TouchableOpacity style={styles.headerBtn}>
        <Text style={styles.headerIcon}>⚙️</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Video Player ────────────────────────────────────────────────────────────
function VideoPlayer({ lesson }) {
  return (
    <View style={styles.videoWrapper}>
      <View style={styles.videoThumb}>
        <View style={styles.videoOverlay} />
        <TouchableOpacity style={styles.playBtn}>
          <Text style={styles.playIcon}>▶</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.lessonTitle}>{lesson.title}</Text>
      {lesson.current !== '—' && (
        <Text style={styles.timeText}>{lesson.current} - {lesson.duration}</Text>
      )}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${lesson.pct * 100}%` }]} />
      </View>
    </View>
  );
}

// ─── Multiple Choice ─────────────────────────────────────────────────────────
function MultipleChoice({ checkpoint, onAnswer }) {
  const [selected, setSelected] = useState(null);

  const handle = (choice, i) => {
    setSelected(i);
    setTimeout(() => onAnswer(choice), 600);
  };

  const choices = checkpoint.choices ?? [];

  return (
    <View style={styles.questionCard}>
      <Text style={styles.checkpointLabel}>{checkpoint.title}</Text>
      <Text style={styles.questionText}>{checkpoint.question}</Text>
      <View style={styles.choiceGrid}>
        {choices.map((c, i) => {
          const isCorrect = c === checkpoint.answer || c === checkpoint.correct_answer;
          return (
            <TouchableOpacity
              key={i}
              style={[
                styles.choiceBtn,
                selected === i && (isCorrect ? styles.choiceCorrect : styles.choiceWrong),
              ]}
              onPress={() => handle(c, i)}
              disabled={selected !== null}
            >
              <Text style={[styles.choiceText, selected === i && styles.choiceTextSelected]}>{c}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ─── True / False ────────────────────────────────────────────────────────────
function TrueFalse({ checkpoint, onAnswer }) {
  const [selected, setSelected] = useState(null);

  const handle = (val) => {
    setSelected(val);
    const str = val ? 'true' : 'false';
    setTimeout(() => onAnswer(str), 600);
  };

  const correctStr = String(checkpoint.answer ?? checkpoint.correct_answer ?? '').toLowerCase();

  return (
    <View style={styles.questionCard}>
      <Text style={styles.checkpointLabel}>{checkpoint.title}</Text>
      <Text style={styles.questionText}>{checkpoint.question}</Text>
      <View style={styles.tfColumn}>
        {[true, false].map((val) => {
          const str = val ? 'true' : 'false';
          const isCorrect = str === correctStr;
          return (
            <TouchableOpacity
              key={String(val)}
              style={[
                styles.tfBtn,
                selected === val && (isCorrect ? styles.choiceCorrect : styles.choiceWrong),
              ]}
              onPress={() => handle(val)}
              disabled={selected !== null}
            >
              <Text style={[styles.tfText, selected === val && styles.choiceTextSelected]}>
                {val ? 'True' : 'False'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ─── Fill in the Blank ───────────────────────────────────────────────────────
function FillBlank({ checkpoint, onAnswer }) {
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handle = () => {
    if (!text.trim()) return;
    setSubmitted(true);
    setTimeout(() => onAnswer(text.trim()), 600);
  };

  return (
    <View style={styles.questionCard}>
      <Text style={styles.checkpointLabel}>{checkpoint.title}</Text>
      <Text style={styles.questionText}>{checkpoint.question}</Text>
      <TextInput
        style={[styles.fillInput, submitted && styles.fillInputDone]}
        value={text}
        onChangeText={setText}
        placeholder="Type your answer..."
        placeholderTextColor={colors.textMuted}
        returnKeyType="done"
        onSubmitEditing={handle}
        editable={!submitted}
      />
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

// ─── Matching ────────────────────────────────────────────────────────────────
function Matching({ checkpoint, onAnswer }) {
  const pairs = checkpoint.pairs ?? [];
  const [rightOrder] = useState(() => [...pairs.map((p) => p.right)].sort(() => Math.random() - 0.5));
  const [matches, setMatches] = useState({});
  const [selectedLeft, setSelectedLeft] = useState(null);

  const handleRight = (r) => {
    if (selectedLeft === null) return;
    const updated = { ...matches, [selectedLeft]: r };
    setMatches(updated);
    setSelectedLeft(null);
    if (Object.keys(updated).length === pairs.length) {
      setTimeout(() => onAnswer('matched'), 400);
    }
  };

  return (
    <View style={styles.questionCard}>
      <Text style={styles.checkpointLabel}>{checkpoint.title}</Text>
      <View style={styles.matchContainer}>
        <View style={styles.matchCol}>
          {pairs.map((p, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.matchLeft, selectedLeft === i && styles.matchSelected, matches[i] && styles.matchMatched]}
              onPress={() => setSelectedLeft(i)}
            >
              <Text style={styles.matchText}>{p.left}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.matchCol}>
          {rightOrder.map((r, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.matchRight, Object.values(matches).includes(r) && styles.matchMatched]}
              onPress={() => handleRight(r)}
            >
              <Text style={styles.matchText}>{r}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

// ─── Result Screen ───────────────────────────────────────────────────────────
function ResultScreen({ score, total, lesson, onRetry, onHome }) {
  const pct = total > 0 ? score / total : 0;
  const stars = pct >= 0.75 ? 3 : pct >= 0.5 ? 2 : 1;
  const starRow = Array.from({ length: 3 }, (_, i) => (i < stars ? '★' : '☆'));

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View style={styles.headerBtn} />
        <Text style={styles.brand}>MasterBakes</Text>
        <TouchableOpacity style={styles.headerBtn}>
          <Text style={styles.headerIcon}>⚙️</Text>
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.resultContent} showsVerticalScrollIndicator={false}>
        <View style={styles.resultHero}>
          <Text style={styles.resultTrophy}>🏆</Text>
        </View>
        <Text style={styles.resultTitle}>Lesson Complete!</Text>
        <Text style={styles.resultSubtitle}>{lesson.title}</Text>
        <View style={styles.starsRow}>
          {starRow.map((s, i) => (
            <Text key={i} style={[styles.starIcon, s === '★' && styles.starFilled]}>{s}</Text>
          ))}
        </View>
        <View style={styles.scoreCard}>
          <View style={styles.scoreBlock}>
            <Text style={styles.scoreNumber}>{score}</Text>
            <Text style={styles.scoreLabel}>Correct</Text>
          </View>
          <View style={styles.scoreDivider} />
          <View style={styles.scoreBlock}>
            <Text style={styles.scoreNumber}>{total - score}</Text>
            <Text style={styles.scoreLabel}>Incorrect</Text>
          </View>
          <View style={styles.scoreDivider} />
          <View style={styles.scoreBlock}>
            <Text style={styles.scoreNumber}>{Math.round(pct * 100)}%</Text>
            <Text style={styles.scoreLabel}>Score</Text>
          </View>
        </View>
        <View style={styles.xpRow}>
          <Text style={styles.coinIcon}>🪙</Text>
          <Text style={styles.xpText}>+{score * 10} coins earned</Text>
        </View>
        <TouchableOpacity style={styles.primaryBtn} onPress={onHome}>
          <Text style={styles.primaryBtnText}>Back to Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={onRetry}>
          <Text style={styles.secondaryBtnText}>Try Again</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Bottom bar ──────────────────────────────────────────────────────────────
function BottomBar({ current, total }) {
  return (
    <View style={styles.bottomBar}>
      <View style={styles.bottomTrack}>
        <View style={[styles.bottomFill, { width: `${(current / total) * 100}%` }]} />
      </View>
    </View>
  );
}

// ─── Main Screen ─────────────────────────────────────────────────────────────
export default function VideoLessonScreen() {
  const router   = useRouter();
  const { user } = useAuth();
  const { courseId, path } = useLocalSearchParams();

  const [loading,     setLoading]     = useState(!!courseId);
  const [lesson,      setLesson]      = useState(FALLBACK_LESSON);
  const [checkpoints, setCheckpoints] = useState(FALLBACK_CHECKPOINTS);
  const [cpIndex,     setCpIndex]     = useState(0);
  const [score,       setScore]       = useState(0);
  const [showResult,  setShowResult]  = useState(false);
  const lessonIdRef = useRef(null);

  useEffect(() => {
    if (!courseId) {
      // Use hardcoded fallback based on path param
      if (path === 'cake') {
        setLesson({ title: 'Cakes | Basic with Babish', duration: '14:32', current: '6:10', pct: 0.42 });
      }
      return;
    }
    loadFromApi(courseId);
  }, [courseId]);

  const loadFromApi = async (cId) => {
    try {
      // 1. Get lessons for this course
      const lessonsRaw  = await coursesApi.getLessons(cId);
      const lessons     = toArr(lessonsRaw);
      if (!lessons.length) throw new Error('no lessons');

      const firstLesson = lessons[0];
      lessonIdRef.current = firstLesson.lesson_id;

      setLesson({
        title:    firstLesson.title ?? 'Lesson',
        duration: '—',
        current:  '—',
        pct:      0,
      });

      // 2. Get activities
      const activitiesRaw = await lessonsApi.getActivities(firstLesson.lesson_id);
      const activities    = toArr(activitiesRaw);
      if (!activities.length) throw new Error('no activities');

      // 3. Get quizzes for each activity (first quiz per activity = one checkpoint)
      const cps = [];
      for (const act of activities) {
        const quizzesRaw = await activitiesApi.getQuizzes(act.activity_id);
        const quizzes    = toArr(quizzesRaw);
        if (!quizzes.length) continue;

        const q = quizzes[0];
        cps.push({
          id:             act.activity_id,
          quiz_id:        q.quiz_id,
          type:           mapType(act.activity_type),
          title:          act.activity_name ?? `Checkpoint #${cps.length + 1}`,
          question:       q.question,
          correct_answer: q.correct_answer,
          answer:         q.correct_answer,
          choices:        q.choices ?? null,  // only if backend returns this
          pairs:          q.pairs   ?? null,  // only if backend returns this
          score_value:    q.score_value ?? 1,
        });
      }

      if (cps.length) setCheckpoints(cps);
    } catch {
      // Keep the fallback checkpoints already set
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = async (answerString) => {
    const cp       = checkpoints[cpIndex];
    let isCorrect  = false;

    if (cp.quiz_id) {
      try {
        const res = await activitiesApi.submitAnswer(cp.quiz_id, answerString);
        isCorrect = res?.is_correct ?? res?.correct ?? checkLocal(cp, answerString);
      } catch {
        isCorrect = checkLocal(cp, answerString);
      }
    } else {
      isCorrect = checkLocal(cp, answerString);
    }

    const newScore = isCorrect ? score + 1 : score;

    if (cpIndex < checkpoints.length - 1) {
      setScore(newScore);
      setCpIndex((i) => i + 1);
    } else {
      setScore(newScore);
      // Fire-and-forget progress/gamification updates
      if (lessonIdRef.current) {
        const lid = lessonIdRef.current;
        Promise.all([
          progressApi.updateProgress({ lesson_id: lid, completion_status: 'completed', score: newScore }),
          gamificationApi.completeLesson({ lesson_id: lid }),
          gamificationApi.submitQuiz({ lesson_id: lid, score: newScore, total: checkpoints.length }),
        ]).catch(() => {});
      }
      setShowResult(true);
    }
  };

  const handleRetry = () => {
    setCpIndex(0);
    setScore(0);
    setShowResult(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LessonHeader onBack={() => router.back()} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.brand} />
          <Text style={styles.loadingText}>Loading lesson…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (showResult) {
    return (
      <ResultScreen
        score={score}
        total={checkpoints.length}
        lesson={lesson}
        onRetry={handleRetry}
        onHome={() => router.replace('/dashboard')}
      />
    );
  }

  const cp = checkpoints[cpIndex];

  const renderQuestion = () => {
    switch (cp.type) {
      case 'multiple_choice': return <MultipleChoice checkpoint={cp} onAnswer={handleAnswer} />;
      case 'true_false':      return <TrueFalse      checkpoint={cp} onAnswer={handleAnswer} />;
      case 'fill_blank':      return <FillBlank      checkpoint={cp} onAnswer={handleAnswer} />;
      case 'matching':        return <Matching       checkpoint={cp} onAnswer={handleAnswer} />;
      default:                return <FillBlank      checkpoint={cp} onAnswer={handleAnswer} />;
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <LessonHeader onBack={cpIndex > 0 ? () => setCpIndex((i) => i - 1) : () => router.back()} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <VideoPlayer lesson={lesson} />
        {renderQuestion()}
      </ScrollView>
      <BottomBar current={cpIndex + 1} total={checkpoints.length} />
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', paddingBottom: spacing.lg },

  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 14, color: colors.textMuted, fontWeight: '600' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  headerBtn: { width: 36, alignItems: 'center' },
  headerIcon: { fontSize: 20 },
  brand: {
    fontSize: 18, fontWeight: '800', fontStyle: 'italic',
    color: colors.brandDark, fontFamily: 'serif',
  },

  videoWrapper: { paddingHorizontal: spacing.md, paddingTop: spacing.md, marginBottom: 4 },
  videoThumb: {
    width: '100%', height: 180, borderRadius: radius.lg,
    backgroundColor: '#3a2a1a', justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
  },
  videoOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.3)' },
  playBtn: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.85)', justifyContent: 'center', alignItems: 'center',
  },
  playIcon: { fontSize: 20, color: colors.brandDark, marginLeft: 4 },
  lessonTitle: {
    fontSize: 14, fontWeight: '700', color: colors.text,
    textAlign: 'center', marginTop: 10, marginBottom: 2,
  },
  timeText: { fontSize: 11, color: colors.textMuted, textAlign: 'center', marginBottom: 6 },
  progressTrack: { height: 5, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.brand, borderRadius: 3 },

  questionCard: {
    marginHorizontal: spacing.md, marginTop: 14,
    backgroundColor: colors.white, borderRadius: radius.xl,
    padding: spacing.md, borderWidth: 1.5, borderColor: colors.border,
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 6, elevation: 2,
  },
  checkpointLabel: { fontSize: 13, fontWeight: '700', color: colors.brand, textAlign: 'center', marginBottom: 6 },
  questionText: {
    fontSize: 15, fontWeight: '600', color: colors.text,
    textAlign: 'center', lineHeight: 22, marginBottom: 18,
  },

  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  choiceBtn: {
    width: '46%', paddingVertical: 18, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg, alignItems: 'center',
  },
  choiceCorrect: { backgroundColor: '#E8F8F0', borderColor: colors.success },
  choiceWrong:   { backgroundColor: '#FEF2F2', borderColor: colors.error },
  choiceText: { fontSize: 14, fontWeight: '600', color: colors.brandDark, textAlign: 'center', lineHeight: 20 },
  choiceTextSelected: { fontWeight: '700' },

  tfColumn: { gap: 12 },
  tfBtn: {
    paddingVertical: 18, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg, alignItems: 'center',
  },
  tfText: { fontSize: 18, fontWeight: '700', color: colors.brandDark },

  fillInput: {
    borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: 14, paddingVertical: 14, fontSize: 15,
    color: colors.text, backgroundColor: colors.inputBg, marginBottom: 12,
  },
  fillInputDone: { borderColor: colors.brand },
  submitBtn: { backgroundColor: colors.brand, borderRadius: radius.full, paddingVertical: 14, alignItems: 'center' },
  submitText: { color: colors.white, fontWeight: '700', fontSize: 15 },

  matchContainer: { flexDirection: 'row', gap: 8 },
  matchCol: { flex: 1, gap: 8 },
  matchLeft: {
    backgroundColor: colors.inputBg, borderWidth: 1.5, borderColor: colors.border,
    borderRadius: radius.md, padding: 10, minHeight: 52, justifyContent: 'center',
  },
  matchRight: {
    backgroundColor: colors.inputBg, borderWidth: 1.5, borderColor: colors.border,
    borderRadius: radius.md, padding: 10, minHeight: 52, justifyContent: 'center',
  },
  matchSelected: { borderColor: colors.brand, backgroundColor: colors.brandLight },
  matchMatched:  { borderColor: colors.success, backgroundColor: '#E8F8F0' },
  matchText: { fontSize: 11, color: colors.text, lineHeight: 15, textAlign: 'center' },

  bottomBar: { paddingHorizontal: spacing.lg, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  bottomTrack: { height: 8, backgroundColor: colors.border, borderRadius: 4, overflow: 'hidden' },
  bottomFill: { height: '100%', backgroundColor: colors.brand, borderRadius: 4 },

  resultContent: {
    flexGrow: 1, alignItems: 'center',
    paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xl,
  },
  resultHero: {
    width: 120, height: 120, borderRadius: 60, backgroundColor: colors.brandLight,
    borderWidth: 2, borderColor: colors.border, justifyContent: 'center', alignItems: 'center',
    marginBottom: spacing.md, shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 12, elevation: 4,
  },
  resultTrophy: { fontSize: 60 },
  resultTitle: {
    fontSize: 28, fontWeight: '900', fontStyle: 'italic', color: colors.brandDark,
    fontFamily: 'serif', textAlign: 'center', marginBottom: 4,
  },
  resultSubtitle: { fontSize: 13, color: colors.textMuted, fontWeight: '600', textAlign: 'center', marginBottom: spacing.md },
  starsRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.md },
  starIcon: { fontSize: 36, color: colors.border },
  starFilled: { color: '#F5A623' },
  scoreCard: {
    flexDirection: 'row', width: '100%', backgroundColor: colors.white,
    borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.border,
    paddingVertical: spacing.md, marginBottom: spacing.md,
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  scoreBlock: { flex: 1, alignItems: 'center' },
  scoreNumber: { fontSize: 28, fontWeight: '900', color: colors.brandDark, fontFamily: 'serif' },
  scoreLabel: { fontSize: 12, fontWeight: '600', color: colors.textMuted, marginTop: 2 },
  scoreDivider: { width: 1, backgroundColor: colors.border, marginVertical: 4 },
  xpRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.brandLight, borderRadius: radius.full,
    paddingHorizontal: 16, paddingVertical: 8, marginBottom: spacing.lg,
    borderWidth: 1, borderColor: colors.border,
  },
  coinIcon: { fontSize: 14 },
  xpText: { fontSize: 14, fontWeight: '700', color: colors.brandDark },
  primaryBtn: {
    width: '100%', backgroundColor: colors.brandDark, borderRadius: radius.full,
    paddingVertical: 16, alignItems: 'center', marginBottom: 12,
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2, shadowRadius: 6, elevation: 3,
  },
  primaryBtnText: { color: colors.white, fontWeight: '800', fontSize: 16 },
  secondaryBtn: {
    width: '100%', backgroundColor: colors.white, borderRadius: radius.full,
    paddingVertical: 16, alignItems: 'center', borderWidth: 1.5, borderColor: colors.border,
  },
  secondaryBtnText: { color: colors.brandDark, fontWeight: '700', fontSize: 16 },
});
