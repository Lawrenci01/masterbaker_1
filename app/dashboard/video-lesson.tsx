// @ts-nocheck
import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Image, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { VideoView, useVideoPlayer } from 'expo-video';
import CoinAnimation from '../../components/src/CoinAnimation';
import { colors, spacing, radius } from '../../components/src/theme';
import { useAuth } from '../../components/src/context/AuthContext';
import { studentApi } from '../../components/src/api/student';
import { queueCoinEntry } from '../../components/src/utils/offlineQueue';

const IMG = {
  coin:  require('../../assets/images/coin.png'),
  baker: require('../../assets/images/baker.png'),
};

// ─── Video & Lesson Data ──────────────────────────────────────────────────────

const LESSON_DATA = {
  cake: {
    title: 'Decorative Cake',
    source: 'https://res.cloudinary.com/duk8noiyl/video/upload/q_auto/f_auto/v1777995772/Sdo-Naga_City_Bread_And_Pastry_Production_Video_Lesson_1_l8bbf1.mp4',
    checkpoints: [
      { id: 'cp1', timestamp: 70, orderIndex: 1, type: 'fill_blank', title: 'Preparation and PPE', question: "What personal protective equipment (PPE) is mentioned that must be prepared before plating?", answer: 'hand gloves' },
      { id: 'cp2', timestamp: 83, orderIndex: 2, type: 'multiple_choice', title: 'The Four Components (Overview)', question: 'Which of the following is NOT one of the four essential components of a plated dessert?', choices: ['Main Item', 'Beverage', 'Crunch Component', 'Sweet Sauce'], answer: 'Beverage' },
      { id: 'cp3', timestamp: 110, orderIndex: 3, type: 'true_false', title: 'The Main Item (Placement & Weight)', question: 'According to the standard mentioned, the main item should weigh between 56 g and 230 g.', answer: 'true' },
      { id: 'cp4', timestamp: 134, orderIndex: 4, type: 'fill_blank', title: 'The Sweet Sauce (Purpose & Texture)', question: "What specific type of sweet sauce is mentioned in the lesson?", answer: 'chocolate syrup' },
      { id: 'cp5', timestamp: 151, orderIndex: 5, type: 'multiple_choice', title: 'The Crunch Component (Examples)', question: 'Which of these is listed as an example of a crunch component?', choices: ['Fresh mint leaves', 'Powdered sugar', 'Caramelized sugar', 'Chocolate syrup'], answer: 'Caramelized sugar' },
      { id: 'cp6', timestamp: 175, orderIndex: 6, type: 'true_false', title: 'The Garnish (Final Touch)', question: 'Garnish should be used heavily to cover the entire plate.', answer: 'false' },
      { id: 'cp7', timestamp: 252, orderIndex: 7, type: 'fill_blank', title: 'Importance & Rubrics (Evaluation)', question: "How many points is the evaluation worth in the rubric?", answer: '10 points' },
    ]
  },
  pie: {
    title: 'Decorative Pie Crust (Pie Path)',
    source: 'https://res.cloudinary.com/duk8noiyl/video/upload/q_auto/f_auto/v1778055271/Decorative_Pie_Crust_Final_4_l8ul2i.mp4',
    checkpoints: [
      { id: 'pie_cp1', timestamp: 37, orderIndex: 1, type: 'fill_blank', title: 'Identification', question: "What essential skill is discussed in this lesson?", answer: 'Decorating and presenting pastry products' },
      { id: 'pie_cp2', timestamp: 61, orderIndex: 2, type: 'true_false', title: 'True or False', question: 'Decorative pie crusts help make products more attractive and increase customer satisfaction.', answer: 'true' },
      { id: 'pie_cp3', timestamp: 78, orderIndex: 3, type: 'fill_blank', title: 'Identification', question: 'Name one tool or material needed before making a decorative pie crust.', answer: 'pie plate' }, 
      { id: 'pie_cp4', timestamp: 111, orderIndex: 4, type: 'multiple_choice', title: 'Multiple Choice', question: 'In the fluted edge technique, what pattern is created on the crust?', choices: ['Straight Line', 'Wavelike pattern', 'Spiral Pattern', 'Checker Pattern'], answer: 'Wavelike pattern' },
      { id: 'pie_cp5', timestamp: 181, orderIndex: 5, type: 'fill_blank', title: 'Identification', question: 'What design can be made using pastry cutouts?', answer: 'leaves' },
    ]
  }
};

const checkLocal = (cp, answer) => {
  const normalizedUser = String(answer).trim().toLowerCase();
  const normalizedCorrect = String(cp.answer).trim().toLowerCase();
  
  if (cp.type === 'true_false') {
    return normalizedUser === normalizedCorrect;
  }
  
  // Specific check for CP3 Pie Path (multiple correct answers)
  if (cp.id === 'pie_cp3') {
    const valid = ['pie plate', 'silicone baking mat', 'rolling pin', 'knife', 'dough cutter', 'molders', 'pie dough'];
    return valid.some(v => normalizedUser.includes(v));
  }
  
  // Specific check for CP5 Pie Path (multiple correct designs)
  if (cp.id === 'pie_cp5') {
    const valid = ['leaves', 'flowers', 'shapes'];
    return valid.some(v => normalizedUser.includes(v));
  }

  return normalizedUser.includes(normalizedCorrect) || normalizedCorrect.includes(normalizedUser);
};

const formatTime = (secs) => {
  const m = Math.floor((secs || 0) / 60);
  const s = Math.floor((secs || 0) % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

// ─── Question Components ──────────────────────────────────────────────────────

function MultipleChoice({ checkpoint, onAnswer, feedback }) {
  const [selected, setSelected] = useState(null);
  const choices = checkpoint.choices ?? [];

  const handle = (choice, i) => {
    if (selected !== null) return;
    setSelected(i);
    setTimeout(() => onAnswer(typeof choice === 'object' ? choice.text : choice), 350);
  };

  const getChoiceStyle = (choice, i) => {
    const text = choice?.text ?? choice;
    const isCorrectChoice = String(text).trim().toLowerCase() === String(checkpoint.answer).trim().toLowerCase();
    if (feedback) {
      if (isCorrectChoice) return styles.choiceCorrect;
      if (selected === i && !feedback.isCorrect) return styles.choiceWrong;
    }
    return selected === i ? styles.choiceSelected : {};
  };

  return (
    <View style={styles.choiceGrid}>
      {choices.map((c, i) => (
        <TouchableOpacity
          key={i}
          style={[styles.choiceBtn, getChoiceStyle(c, i)]}
          onPress={() => handle(c, i)}
          disabled={selected !== null}
        >
          <Text style={styles.choiceText}>{c?.text ?? c}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function FeedbackBanner({ feedback }) {
  if (!feedback) return null;
  return (
    <View style={[styles.feedbackBanner, feedback.isCorrect ? styles.feedbackCorrect : styles.feedbackIncorrect]}>
      <Ionicons
        name={feedback.isCorrect ? 'checkmark-circle' : 'close-circle'}
        size={20}
        color={feedback.isCorrect ? '#2D7A4F' : '#C0392B'}
      />
      <Text style={[styles.feedbackText, { color: feedback.isCorrect ? '#2D7A4F' : '#C0392B' }]}>
        {feedback.isCorrect
          ? 'Correct!'
          : `Incorrect — Correct answer: ${feedback.correctAnswer}`}
      </Text>
    </View>
  );
}

function TrueFalse({ checkpoint, onAnswer, feedback }) {
  const [selected, setSelected] = useState(null);

  const handle = (val) => {
    if (selected !== null) return;
    setSelected(val);
    setTimeout(() => onAnswer(val ? 'true' : 'false'), 350);
  };

  const getBtnStyle = (val) => {
    const isCorrectChoice = String(val) === String(checkpoint.answer).trim().toLowerCase();
    if (feedback) {
      if (isCorrectChoice) return styles.choiceCorrect;
      if (selected === val && !feedback.isCorrect) return styles.choiceWrong;
    }
    return selected === val ? styles.choiceSelected : {};
  };

  return (
    <View style={styles.tfRow}>
      {[true, false].map((val) => (
        <TouchableOpacity
          key={String(val)}
          style={[styles.tfBtn, getBtnStyle(val)]}
          onPress={() => handle(val)}
          disabled={selected !== null}
        >
          <Text style={styles.tfText}>{val ? 'True' : 'False'}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function FillBlank({ onAnswer, feedback }) {
  const [text,      setText]      = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handle = () => {
    if (!text.trim() || submitted) return;
    setSubmitted(true);
    setTimeout(() => onAnswer(text.trim()), 350);
  };

  const borderColor = feedback
    ? (feedback.isCorrect ? '#2D7A4F' : '#C0392B')
    : submitted ? colors.brand : '#E9D7C3';

  return (
    <View>
      <TextInput
        style={[styles.fillInput, { borderColor }]}
        value={text}
        onChangeText={setText}
        placeholder="Type your answer…"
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

// ─── Result Screen ────────────────────────────────────────────────────────────
function ResultScreen({ score, total, coins, user, onRetry, onHome }) {
  const [showCoins, setShowCoins] = useState(true);
  const raw  = user?.name ?? user?.firstname ?? user?.firstName ?? '';
  const name = (!raw || raw.toLowerCase() === 'null' || raw.toLowerCase() === 'undefined')
    ? 'Chef'
    : raw.split(' ')[0];

  return (
    <SafeAreaView style={styles.safe}>
      {showCoins && <CoinAnimation onFinish={() => setShowCoins(false)} />}

      <View style={styles.header}>
        <TouchableOpacity style={styles.headerBtn} onPress={onHome}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="arrow-back" size={24} color="#8B5E3C" />
        </TouchableOpacity>
        <Text style={styles.brandTitle}>MasterBaker</Text>
        <View style={styles.headerBtn} />
      </View>

      <View style={styles.resultWrapper}>
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>Lesson Complete!</Text>

          <View style={styles.resultCircle}>
            <Text style={styles.resultScore}>{score}/{total}</Text>
          </View>

          <View style={styles.pointsBox}>
            <Text style={styles.pointsText}>Points Earned: {(500 + score * 20).toLocaleString()}</Text>
          </View>

          <TouchableOpacity style={styles.retryBtn} onPress={onRetry}>
            <Text style={styles.retryText}>Watch Again</Text>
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
  const { path, courseId } = useLocalSearchParams();
  const { user, coins, addCoins } = useAuth();

  // Get current lesson data based on path (default to cake)
  const lessonKey = path === 'pie' ? 'pie' : 'cake';
  const currentLessonData = LESSON_DATA[lessonKey];
  const CHECKPOINTS = currentLessonData.checkpoints;
  const LESSON_TITLE = currentLessonData.title;

  const player = useVideoPlayer({ uri: currentLessonData.source }, (p) => {
    p.loop = false;
    p.play();
  });

  const [isPlaying,   setIsPlaying]   = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration,    setDuration]    = useState(0);
  const [activeCpIdx, setActiveCpIdx] = useState(null);
  const [answeredIds, setAnsweredIds] = useState([]);
  const [score,       setScore]       = useState(0);
  const [showResult,  setShowResult]  = useState(false);
  const [error,       setError]       = useState(null);
  const [feedback,    setFeedback]    = useState(null);

  const scoreRef    = useRef(0);
  const shownRef    = useRef(new Set());
  const finishRef   = useRef(null);
  const durationRef = useRef(0);

  // Track status and errors
  useEffect(() => {
    const statusSub = player.addListener('statusChange', (status, oldStatus, error) => {
      console.log('Video Player Status Changed:', status, 'Error:', error);
      if (status === 'error') {
        setError(error?.message ?? 'Failed to load video. Status: ' + status);
      }
    });
    return () => statusSub.remove();
  }, [player]);

  // Log the source once
  useEffect(() => {
    console.log('Final VIDEO_SOURCE used:', currentLessonData.source);
  }, [lessonKey]);

  // Track playing state from player
  useEffect(() => {
    const sub = player.addListener('playingChange', ({ isPlaying: p }) => {
      setIsPlaying(p);
    });
    return () => sub.remove();
  }, [player]);

  // Track metadata (duration)
  useEffect(() => {
    const sub = player.addListener('metadataChange', (metadata) => {
      if (metadata.duration > 0) {
        setDuration(metadata.duration);
        durationRef.current = metadata.duration;
      }
    });
    return () => sub.remove();
  }, [player]);

  // Video ended → show result
  useEffect(() => {
    const sub = player.addListener('playToEnd', () => finishRef.current?.());
    return () => sub.remove();
  }, [player]);

  // Checkpoint polling — runs only while video is playing
  useEffect(() => {
    if (!isPlaying || activeCpIdx !== null || showResult) return;

    const interval = setInterval(() => {
      const t = player.currentTime ?? 0;
      const d = player.duration   ?? 0;

      setCurrentTime(t);
      if (d > 0 && durationRef.current === 0) {
        durationRef.current = d;
        setDuration(d);
      }

      for (let i = 0; i < CHECKPOINTS.length; i++) {
        const cp = CHECKPOINTS[i];
        if (!shownRef.current.has(cp.id) && t >= cp.timestamp) {
          shownRef.current.add(cp.id);
          player.pause();
          setActiveCpIdx(i);
          clearInterval(interval);
          break;
        }
      }
    }, 500);

    return () => clearInterval(interval);
  }, [isPlaying, activeCpIdx, showResult, player]);

  const handleAnswer = (answerVal) => {
    const cp = CHECKPOINTS[activeCpIdx];
    if (!cp) return;

    const isCorrect = checkLocal(cp, answerVal);
    if (isCorrect) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
    }
    setAnsweredIds(prev => [...prev, cp.id]);
    setFeedback({ isCorrect, correctAnswer: cp.answer });

    setTimeout(() => {
      setFeedback(null);
      setActiveCpIdx(null);
      player.play();
    }, 2000);
  };

  const finishLesson = () => {
    const pointsEarned = 500 + scoreRef.current * 20;
    addCoins?.(pointsEarned);
    setShowResult(true);

    // Report completion to backend; queue the coins if offline so they sync later
    const uid = user?.id ?? user?.user_id ?? user?.student_id ?? null;
    if (courseId) {
      studentApi.endActivity(courseId, {
        score: scoreRef.current,
        total: CHECKPOINTS.length,
        points_earned: pointsEarned,
        path: path || 'cake',
        completed_at: new Date().toISOString(),
      }).catch((err) => {
        const isNetwork =
          err instanceof TypeError ||
          err?.message === 'Network request failed' ||
          err?.message === 'Failed to fetch';
        if (isNetwork && uid) {
          queueCoinEntry(uid, pointsEarned, 'lesson_completion');
        }
      });
    }
  };
  finishRef.current = finishLesson;

  const handleRetry = () => {
    scoreRef.current    = 0;
    shownRef.current    = new Set();
    durationRef.current = 0;
    setScore(0);
    setAnsweredIds([]);
    setActiveCpIdx(null);
    setShowResult(false);
    setCurrentTime(0);
    setDuration(0);
    player.seekBy(-(player.currentTime ?? 0));
    player.play();
  };

  const renderQuestion = (cp) => {
    const props = { checkpoint: cp, onAnswer: handleAnswer, feedback };
    switch (cp.type) {
      case 'multiple_choice': return <MultipleChoice key={cp.id} {...props} />;
      case 'true_false':      return <TrueFalse      key={cp.id} {...props} />;
      case 'fill_blank':
      default:                return <FillBlank      key={cp.id} {...props} />;
    }
  };

  if (showResult) {
    return (
      <ResultScreen
        score={score}
        total={CHECKPOINTS.length}
        coins={coins}
        user={user}
        onRetry={handleRetry}
        onHome={() => router.replace('/dashboard')}
      />
    );
  }

  const activeCp = activeCpIdx !== null ? CHECKPOINTS[activeCpIdx] : null;
  const progress  = CHECKPOINTS.length > 0 ? answeredIds.length / CHECKPOINTS.length : 0;

  return (
    <SafeAreaView style={styles.safe}>
      {/* ── Header ───────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.canGoBack() ? router.back() : router.replace('/dashboard')}
          style={styles.headerBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={24} color="#8B5E3C" />
        </TouchableOpacity>
        <Text style={styles.brandTitle}>MasterBaker</Text>
        <View style={styles.headerBtn} />
      </View>

      <View style={{ flex: 1 }}>
        {/* ── Video Player ─────────────────────────────────────── */}
        <View style={styles.videoArea}>
          <View style={styles.videoContainer}>
            <VideoView
              player={player}
              style={styles.videoWrapper}
              fullscreenOptions={{ enabled: false }}
              allowsPictureInPicture={false}
              contentFit="contain"
              nativeControls={false}
            />

            {error && (
              <View style={styles.errorOverlay}>
                <Ionicons name="alert-circle" size={48} color={colors.error} />
                <Text style={styles.errorText}>{error}</Text>
                <TouchableOpacity style={styles.retryBtnSmall} onPress={() => { setError(null); player.play(); }}>
                  <Text style={styles.retryTextSmall}>Try Again</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Title + time progress */}
          <View style={styles.videoMeta}>
            <Text style={styles.lessonTitleText}>{LESSON_TITLE}</Text>
            <View style={styles.timeProgressBarContainer}>
              <View style={styles.timeProgressTrack}>
                <View
                  style={[
                    styles.timeProgressFill,
                    { width: `${Math.min((currentTime / (duration || 1)) * 100, 100)}%` },
                  ]}
                />
              </View>
              <Text style={styles.timeLabel}>
                {formatTime(currentTime)} — {formatTime(duration)}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Checkpoint / Waiting area ─────────────────────────── */}
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {activeCp ? (
            <View style={styles.checkpointSection}>
              <View style={styles.checkpointCard}>
                <Text style={styles.checkpointBadge}>
                  Checkpoint {activeCp.orderIndex} of {CHECKPOINTS.length}
                </Text>
                <Text style={styles.checkpointTitle}>{activeCp.title}</Text>
                <Text style={styles.checkpointQuestion}>{activeCp.question}</Text>
              </View>
              <View style={styles.answerSection}>
                {renderQuestion(activeCp)}
              </View>
              <FeedbackBanner feedback={feedback} />
            </View>
          ) : (
            <View style={styles.waitingArea}>
              <View style={styles.waitingCard}>
                <Ionicons
                  name="play-circle-outline"
                  size={56}
                  color="#D2B48C"
                />
                <Text style={styles.waitingTitle}>Watch carefully!</Text>
                <Text style={styles.waitingText}>
                  Questions will appear here at each checkpoint. Answer them to earn points.
                </Text>
              </View>
            </View>
          )}
        </ScrollView>

        {/* ── Overall progress bar ──────────────────────────────── */}
        <View style={styles.bottomProgressArea}>
          <View style={styles.overallProgressTrack}>
            <View style={[styles.overallProgressFill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.progressLabel}>
            {answeredIds.length}/{CHECKPOINTS.length} checkpoints answered
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FDF7F0' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#E9D7C3',
  },
  headerBtn:  { width: 40, alignItems: 'center' },
  brandTitle: { fontSize: 22, fontWeight: '800', color: '#8B5E3C', fontStyle: 'italic' },

  // ── Video ─────────────────────────────────────────────────
  videoArea:      { 
    paddingTop: 16, 
    paddingHorizontal: 12,
  },
  videoContainer: {
    width: '100%', 
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    position: 'relative',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#E9D7C3',
    overflow: 'hidden',
    // Shadow for iOS
    shadowColor: '#8B5E3C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    // Elevation for Android
    elevation: 6,
  },
  videoWrapper: { width: '100%', height: '100%' },

  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  errorText: {
    color: '#FFF', fontSize: 14, textAlign: 'center',
    marginTop: 10, marginBottom: 20, fontWeight: '600',
  },
  retryBtnSmall: {
    backgroundColor: colors.brand,
    paddingHorizontal: 20, paddingVertical: 10, borderRadius: radius.full,
  },
  retryTextSmall: { color: '#FFF', fontWeight: '800', fontSize: 13 },

  videoMeta: {
    alignItems: 'center', marginTop: 10,
    paddingHorizontal: 20, paddingBottom: 6,
  },
  lessonTitleText:          { fontSize: 16, fontWeight: '800', color: '#8B5E3C', textAlign: 'center', marginBottom: 6 },
  timeProgressBarContainer: { width: '100%', alignItems: 'center', gap: 4 },
  timeProgressTrack: {
    width: '100%', height: 7,
    backgroundColor: '#FFF', borderRadius: 4,
    borderWidth: 1, borderColor: '#E9D7C3', overflow: 'hidden',
  },
  timeProgressFill: { height: '100%', backgroundColor: '#8B5E3C' },
  timeLabel:        { fontSize: 11, color: '#A67C52', fontWeight: '600' },

  // ── Content ───────────────────────────────────────────────
  scrollArea:    { flex: 1, marginTop: 8 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 16, flexGrow: 1 },

  checkpointSection: { gap: 14 },
  checkpointCard: {
    backgroundColor: '#FFF', borderRadius: 14,
    borderWidth: 1.5, borderColor: '#E9D7C3',
    paddingHorizontal: 20, paddingVertical: 18, alignItems: 'center',
    shadowColor: '#8B5E3C', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1, shadowRadius: 4, elevation: 3,
  },
  checkpointBadge: {
    fontSize: 11, fontWeight: '800', color: '#A67C52',
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4,
  },
  checkpointTitle:   { fontSize: 13, fontWeight: '700', color: '#C4A882', marginBottom: 10 },
  checkpointQuestion:{ fontSize: 17, fontWeight: '700', color: '#5C3D1E', textAlign: 'center', lineHeight: 25 },
  answerSection:     { width: '100%' },

  waitingArea: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  waitingCard: {
    width: '100%', backgroundColor: '#FFF', borderRadius: 20,
    borderWidth: 1.5, borderColor: '#E9D7C3',
    paddingVertical: 44, paddingHorizontal: 28,
    alignItems: 'center', gap: 12,
    shadowColor: '#8B5E3C', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  waitingTitle: { fontSize: 18, fontWeight: '800', color: '#C4A882' },
  waitingText:  { fontSize: 14, color: '#D2B48C', fontWeight: '500', textAlign: 'center', lineHeight: 22 },

  // ── Bottom progress ───────────────────────────────────────
  bottomProgressArea: {
    paddingHorizontal: 32, paddingVertical: 12,
    borderTopWidth: 1, borderTopColor: '#E9D7C3',
    backgroundColor: '#FDF7F0', gap: 5, alignItems: 'center',
  },
  overallProgressTrack: {
    width: '100%', height: 10,
    backgroundColor: '#FFF', borderRadius: 5,
    borderWidth: 1, borderColor: '#E9D7C3', overflow: 'hidden',
  },
  overallProgressFill: { height: '100%', backgroundColor: '#8B5E3C' },
  progressLabel: { fontSize: 12, color: '#A67C52', fontWeight: '600' },

  // ── Feedback Banner ───────────────────────────────────────
  feedbackBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderRadius: 12, paddingHorizontal: 18, paddingVertical: 16,
    borderWidth: 1.5,
  },
  feedbackCorrect:   { backgroundColor: '#EAFAF1', borderColor: '#2D7A4F' },
  feedbackIncorrect: { backgroundColor: '#FDEDEC', borderColor: '#C0392B' },
  feedbackText:      { fontSize: 15, fontWeight: '700', flexShrink: 1 },

  // ── Question: Multiple Choice ─────────────────────────────
  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  choiceBtn: {
    width: '47%', paddingVertical: 22, paddingHorizontal: 8,
    borderRadius: radius.lg, borderWidth: 1.5,
    borderColor: '#E9D7C3', backgroundColor: '#FFF', alignItems: 'center',
  },
  choiceSelected: { backgroundColor: '#F5EDE0', borderColor: '#8B5E3C' },
  choiceCorrect:  { backgroundColor: '#EAFAF1', borderColor: '#2D7A4F' },
  choiceWrong:    { backgroundColor: '#FDEDEC', borderColor: '#C0392B' },
  choiceText:     { fontSize: 14, fontWeight: '700', color: '#5C3D1E', textAlign: 'center', lineHeight: 20 },

  // ── Question: True/False ──────────────────────────────────
  tfRow: { flexDirection: 'row', gap: 14 },
  tfBtn: {
    flex: 1, paddingVertical: 28,
    borderRadius: radius.lg, borderWidth: 1.5,
    borderColor: '#E9D7C3', backgroundColor: '#FFF', alignItems: 'center',
  },
  tfText: { fontSize: 20, fontWeight: '800', color: '#5C3D1E' },

  // ── Question: Fill Blank ──────────────────────────────────
  fillInput: {
    borderWidth: 1.5, borderColor: '#E9D7C3', borderRadius: radius.md,
    paddingHorizontal: 20, paddingVertical: 22,
    fontSize: 17, color: '#5C3D1E', backgroundColor: '#FFF',
    marginBottom: 14, textAlign: 'center', fontWeight: '700',
    borderBottomWidth: 3,
  },
  submitBtn:  { backgroundColor: '#8B5E3C', borderRadius: radius.full, paddingVertical: 18, alignItems: 'center' },
  submitText: { color: '#FFF', fontWeight: '800', fontSize: 16 },

  // ── Result Screen ─────────────────────────────────────────
  resultWrapper: { flex: 1, justifyContent: 'center', paddingHorizontal: 20 },
  resultCard: {
    backgroundColor: '#FFF', borderRadius: 20,
    borderWidth: 1.5, borderColor: '#E9D7C3',
    padding: 30, alignItems: 'center',
    shadowColor: '#8B5E3C', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15, shadowRadius: 10, elevation: 5,
  },
  resultTitle:  { fontSize: 24, fontWeight: '900', color: '#8B5E3C', marginBottom: 20 },
  resultCircle: {
    width: 120, height: 120, borderRadius: 60,
    backgroundColor: '#8B5E3C',
    justifyContent: 'center', alignItems: 'center', marginBottom: 24,
  },
  resultScore: { fontSize: 36, fontWeight: '900', color: '#FFF' },
  pointsBox: {
    width: '100%', backgroundColor: '#FDF7F0', borderRadius: 12,
    paddingVertical: 15, alignItems: 'center', marginBottom: 20,
    borderWidth: 1, borderColor: '#E9D7C3',
  },
  pointsText: { fontSize: 16, fontWeight: '800', color: '#8B5E3C' },
  retryBtn: {
    width: '100%', backgroundColor: '#F5EDE0', borderRadius: 25,
    paddingVertical: 14, alignItems: 'center', marginBottom: 10,
    borderWidth: 1.5, borderColor: '#E9D7C3',
  },
  retryText: { color: '#8B5E3C', fontWeight: '800', fontSize: 15 },
  homeBtn:   { width: '100%', backgroundColor: '#8B5E3C', borderRadius: 25, paddingVertical: 14, alignItems: 'center' },
  homeText:  { color: '#FFF', fontWeight: '800', fontSize: 15 },
  resultBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 15,
    borderTopWidth: 1, borderTopColor: '#E9D7C3',
  },
  coinBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFF', borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 6, gap: 4,
    borderWidth: 1, borderColor: '#E9D7C3',
  },
  coinImg:      { width: 18, height: 18 },
  coinText:     { fontSize: 14, fontWeight: '700', color: '#8B5E3C' },
  avatarCircle: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center',
    overflow: 'hidden', borderWidth: 1, borderColor: '#E9D7C3',
  },
  avatarImg: { width: '80%', height: '80%' },
});
