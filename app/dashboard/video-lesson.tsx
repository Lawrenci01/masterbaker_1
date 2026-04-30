// @ts-nocheck
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import YoutubePlayer from 'react-native-youtube-iframe';
import CoinAnimation from '../../components/src/CoinAnimation';
import { colors, spacing, radius } from '../../components/src/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { studentApi } from '../../components/src/api/student';
import { gamificationApi, achievementsApi } from '../../components/src/api/progress';
import { getAchievementIcon } from '../../components/src/achievements';
import { useAuth } from '../../components/src/context/AuthContext';

const getUserId = (u) => u?.id ?? u?.user_id ?? u?.student_id ?? u?.uid ?? null;
const achKey    = (uid) => uid ? `userAchievements_${uid}` : 'userAchievements';

const IMG = {
  coin:  require('../../assets/images/coin.png'),
  baker: require('../../assets/images/baker.png'),
};

// ─── Response parsers ────────────────────────────────────────────────────────
const mapType = (t = '') => {
  const s = t.toLowerCase();
  if (s.includes('true') || s.includes('false') || s === 'true_false') return 'true_false';
  if (s.includes('multiple') && s.includes('select'))                   return 'multiple_select';
  if (s.includes('multiple') || s.includes('choice'))                   return 'multiple_choice';
  if (s.includes('fill') || s.includes('blank') || s.includes('identification')) return 'fill_blank';
  if (s.includes('match'))                                               return 'matching';
  return 'multiple_choice';
};

// GET /api/student/activities/:id/learn  (returns video + checkpoints + questions)
const parseLean = (data) => {
  const raw = data?.data ?? data;

  // ── Video URL ──────────────────────────────────────────
  let videoUrl = raw?.video_url ?? raw?.video_link ?? raw?.url ?? raw?.link ?? null;
  if (!videoUrl) {
    const vObj = raw?.video;
    if (vObj && typeof vObj === 'object') {
      videoUrl = vObj.url ?? vObj.video_url ?? vObj.video_link ?? vObj.link ?? null;
    }
  }
  if (!videoUrl) {
    const vArr = Array.isArray(raw?.videos) ? raw.videos : null;
    if (vArr?.length) {
      const v = vArr[0];
      videoUrl = v.video_url ?? v.url ?? v.video_link ?? v.link ?? null;
    }
  }

  const title      = raw?.title ?? raw?.activity_name ?? raw?.name ?? raw?.lesson_title ?? 'Lesson';
  const activityId = raw?.activity_id ?? null;

  // ── Checkpoints / questions ───────────────────────────
  const cpList =
    (Array.isArray(raw?.checkpoints)        ? raw.checkpoints        : null) ??
    (Array.isArray(raw?.questions)          ? raw.questions          : null) ??
    (Array.isArray(raw?.data?.checkpoints)  ? raw.data.checkpoints  : null) ??
    (Array.isArray(raw)                     ? raw                    : []);

  const checkpoints = [];

  cpList.forEach((cp, cpIdx) => {
    const nestedQs = Array.isArray(cp.questions) ? cp.questions : [];

    if (nestedQs.length) {
      // New API: checkpoint has nested questions[], options are {option_id, option_text} objects
      nestedQs.forEach((q, qIdx) => {
        const rawOpts = Array.isArray(q.options) ? q.options : [];
        // Keep {id, text} so we can submit option_id to the API
        const choices = rawOpts.length
          ? rawOpts.map(o => typeof o === 'object'
              ? { id: o.option_id ?? null, text: o.option_text ?? String(o) }
              : { id: null, text: String(o) })
          : null;

        const ts = cp.timestamp ?? cp.checkpoint_time ?? cp.stop_time ?? cp.time ?? null;
        const finalTs = ts != null ? Number(ts) : (cp.order_index ?? cpIdx + 1) * 30;

        checkpoints.push({
          id:           q.question_id ?? `${cpIdx}-${qIdx}`,
          checkpointId: cp.checkpoint_id ?? cp.id,
          questionId:   q.question_id,
          activityId,
          orderIndex:   cp.order_index ?? cpIdx + 1,
          timestamp:    finalTs,
          type:         mapType(q.question_type ?? q.type ?? ''),
          title:        cp.title ?? `Checkpoint #${cpIdx + 1}`,
          question:     q.question_text ?? q.question ?? '',
          answer:       q.correct_answer ?? q.answer ?? '',
          choices,
          pairs:        q.pairs ?? null,
        });
      });
    } else {
      // Old/flat format: question fields directly on cp
      const rawOpts = Array.isArray(cp.options) ? cp.options : null;
      const choices = rawOpts
        ? rawOpts.map(o => typeof o === 'object'
            ? { id: o.option_id ?? null, text: o.option_text ?? String(o) }
            : { id: null, text: String(o) })
        : (cp.choices ?? null);
      checkpoints.push({
        id:           cp.id ?? cp.checkpoint_id ?? cp.quiz_id ?? cpIdx,
        checkpointId: cp.checkpoint_id ?? cp.id,
        questionId:   cp.question_id ?? null,
        activityId,
        orderIndex:   cp.order_index ?? cpIdx + 1,
        timestamp:    cp.timestamp ?? cp.time ?? cp.checkpoint_time ?? cp.stop_time ?? (cpIdx + 1) * 30,
        type:         mapType(cp.type ?? cp.question_type ?? ''),
        title:        cp.title ?? `Checkpoint #${cpIdx + 1}`,
        question:     cp.question ?? cp.question_text ?? '',
        answer:       cp.correct_answer ?? cp.answer ?? '',
        choices,
        pairs:        cp.pairs ?? null,
      });
    }
  });

  console.log('[parseLean] videoUrl:', videoUrl, '| checkpoints:', checkpoints.length);
  return { videoUrl, title, checkpoints, activityId };
};

const checkLocal = (cp, answer) => {
  if (cp.type === 'matching')   return true;
  if (cp.type === 'true_false') return String(answer).toLowerCase() === String(cp.answer).toLowerCase();
  
  if (cp.type === 'multiple_select') {
    const userAns = String(answer).split(',').map(s => s.trim().toLowerCase()).sort();
    const correctAns = String(cp.answer).split(',').map(s => s.trim().toLowerCase()).sort();
    return JSON.stringify(userAns) === JSON.stringify(correctAns);
  }

  return String(answer).trim().toLowerCase() === String(cp.answer ?? '').toLowerCase();
};

// ─── Question Components ─────────────────────────────────────────────────────
// Each auto-calls onAnswer after a brief feedback delay — no "must be correct" gate.

function MultipleChoice({ checkpoint, onAnswer }) {
  const [selected, setSelected] = useState(null);
  const choices = checkpoint.choices ?? [];

  const handle = (choice, i) => {
    if (selected !== null) return;
    setSelected(i);
    // Submit text as per PDF example (given_answer: "45 Minutes")
    const val = typeof choice === 'object' ? (choice.text ?? choice.id) : choice;
    setTimeout(() => onAnswer(val), 350);
  };

  return (
    <View style={styles.choiceGrid}>
      {choices.map((c, i) => (
        <TouchableOpacity
          key={i}
          style={[styles.choiceBtn, selected === i && styles.choiceSelected]}
          onPress={() => handle(c, i)}
          disabled={selected !== null}
        >
          <Text style={styles.choiceText}>{c?.text ?? c}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function TrueFalse({ checkpoint, onAnswer }) {
  const [selected, setSelected] = useState(null);

  const handle = (val) => {
    if (selected !== null) return;
    setSelected(val);
    setTimeout(() => onAnswer(val ? 'true' : 'false'), 350);
  };

  return (
    <View style={styles.tfRow}>
      {[true, false].map((val) => (
        <TouchableOpacity
          key={String(val)}
          style={[styles.tfBtn, selected === val && styles.choiceSelected]}
          onPress={() => handle(val)}
          disabled={selected !== null}
        >
          <Text style={styles.tfText}>{val ? 'True' : 'False'}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function FillBlank({ checkpoint, onAnswer }) {
  const [text,      setText]      = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handle = () => {
    if (!text.trim() || submitted) return;
    setSubmitted(true);
    setTimeout(() => onAnswer(text.trim()), 350);
  };

  return (
    <View>
      <TextInput
        style={[styles.fillInput, submitted && { borderColor: colors.brand, backgroundColor: colors.brandLight }]}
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

  if (!pairs || pairs.length === 0) {
    return (
      <View style={{ padding: 20, alignItems: 'center' }}>
        <Text style={{ color: colors.textMuted }}>No matching pairs available.</Text>
      </View>
    );
  }

  return (
    <View style={styles.matchWrapper}>
      <Text style={styles.matchingHeading}>Matching Type Question</Text>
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

function MultipleSelect({ checkpoint, onAnswer }) {
  const [selected, setSelected] = useState([]);
  const choices = checkpoint.choices ?? [];

  const toggle = (i) => {
    setSelected(prev => 
      prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]
    );
  };

  const handle = () => {
    if (selected.length === 0) return;
    const vals = selected.map(i => {
      const choice = choices[i];
      return typeof choice === 'object' ? (choice.text ?? choice.id) : choice;
    });
    onAnswer(vals.join(', '));
  };

  return (
    <View>
      <View style={styles.choiceGrid}>
        {choices.map((c, i) => (
          <TouchableOpacity
            key={i}
            style={[styles.choiceBtn, selected.includes(i) && styles.choiceSelected]}
            onPress={() => toggle(i)}
          >
            <Text style={styles.choiceText}>{c?.text ?? c}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity
        style={[styles.submitBtn, { marginTop: 16 }, selected.length === 0 && { opacity: 0.5 }]}
        onPress={handle}
        disabled={selected.length === 0}
      >
        <Text style={styles.submitText}>Submit Selection</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Result Screen ────────────────────────────────────────────────────────────
function ResultScreen({ score, total, passed, coins, user, summary, onRetry, onHome, resolvedActivityId }) {
  const [showCoins, setShowCoins] = useState(true);

  const raw  = user?.name ?? user?.firstname ?? user?.firstName ?? '';
  const name = (!raw || raw.toLowerCase() === 'null' || raw.toLowerCase() === 'undefined')
    ? 'Chef'
    : raw.split(' ')[0];

  // Use summary from API if available
  const displayScore  = summary?.score ?? `${score}/${total}`;
  const displayPassed = summary?.passed ?? passed;
  const correctCount  = summary?.correct ?? score;
  const totalCount    = summary?.total_questions ?? total;

  return (
    <SafeAreaView style={styles.safe}>
      {showCoins && <CoinAnimation onFinish={() => setShowCoins(false)} />}

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerBtn}
          onPress={onHome}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={24} color="#8B5E3C" />
        </TouchableOpacity>
        <Text style={styles.brandTitle}>MasterBaker</Text>
        <View style={styles.headerBtn} />
      </View>

      <View style={styles.resultWrapper}>
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>Activity Result</Text>

          <View style={styles.resultCircle}>
            <Text style={styles.resultScore}>{displayScore}</Text>
          </View>

          {displayPassed && (
            <View style={styles.achievementBadge}>
              <View style={styles.achIconWrap}>
                <Image 
                  source={getAchievementIcon(`lesson_complete_${resolvedActivityId ?? 'video'}`)} 
                  style={{ width: 32, height: 32 }} 
                  resizeMode="contain" 
                />
              </View>
              <View style={styles.achInfo}>
                <Text style={styles.achTitle}>Activity Completed!</Text>
                <Text style={styles.achDesc}>You passed with {correctCount} correct answers.</Text>
              </View>
            </View>
          )}

          <View style={styles.pointsBox}>
            <Text style={styles.pointsText}>Points Earned: {correctCount * 20}</Text>
            {summary?.percentage != null && (
              <Text style={[styles.pointsText, { fontSize: 13, marginTop: 4, color: colors.textMuted }]}>
                Accuracy: {summary.percentage}%
              </Text>
            )}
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

const getYouTubeId = (url) => {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : url;
};

const CAKE_PATH_CHECKPOINTS = [
  // Checkpoint 1: Major Ingredients in Cake Making
  { id: 'cake_q1', timestamp: 45, orderIndex: 1, type: 'multiple_choice', title: 'Major Ingredients', question: 'Which type of flour is most commonly used in cake making for a tender crumb?', choices: ['Bread Flour', 'Cake Flour', 'All-purpose Flour', 'Whole Wheat Flour'], answer: 'Cake Flour' },
  { id: 'cake_q2', timestamp: 45, orderIndex: 2, type: 'true_false', title: 'Major Ingredients', question: 'Sugar not only adds sweetness but also helps in tenderizing the cake and retaining moisture.', answer: 'true' },
  
  // Checkpoint 2: Mixing and Leavening
  { id: 'cake_q3', timestamp: 95, orderIndex: 3, type: 'fill_blank', title: 'Mixing & Leavening', question: 'What is the chemical leavening agent often used in cakes that reacts with moisture and heat?', answer: 'Baking Powder' },
  
  // Checkpoint 3: Baking Process
  { id: 'cake_q4', timestamp: 140, orderIndex: 4, type: 'multiple_choice', title: 'Baking Process', question: 'How do you check if a cake is fully baked?', choices: ['By its color only', 'By pressing the top', 'By inserting a toothpick/skewer', 'By the smell'], answer: 'By inserting a toothpick/skewer' },

  // Checkpoint 4: Common Garnishes (Matching - Based on 2:35 timestamp)
  { 
    id: 'cake_q5', 
    timestamp: 155, 
    orderIndex: 5, 
    type: 'matching', 
    title: 'Common Garnishes', 
    question: 'Match each garnish mentioned in the video to its typical description.',
    pairs: [
      { left: 'Fresh Mint Leaves', right: 'Natural green accent' },
      { left: 'Powdered Sugar', right: 'Dusting on top' },
      { left: 'Chocolate Piping', right: 'Detailed designs' },
      { left: 'Sugar Work', right: 'Intricate sweet decor' }
    ]
  },
];

const BREAD_MAKING_CHECKPOINTS = CAKE_PATH_CHECKPOINTS;


const PIE_MAKING_CHECKPOINTS = [
  // Checkpoint 1: Preparation and Hygiene 01:28
  { 
    id: 'pie_cp1', 
    timestamp: 88, 
    orderIndex: 1,
    type: 'multiple_select', 
    title: 'Preparation and Hygiene', 
    question: 'Which of the following items are considered part of the Personal Protective Equipment (PPE) mentioned by Mom Marian? (Select all that apply)', 
    choices: ['Apron', 'Hairnet', 'Rolling pin', 'Clean hands'], 
    answer: 'Apron, Hairnet, Clean hands' 
  },
  // Checkpoint 2: The Fluted Edge 01:48
  { 
    id: 'pie_cp2', 
    timestamp: 108, 
    orderIndex: 2,
    type: 'true_false', 
    title: 'The Fluted Edge', 
    question: 'True or False: To create a fluted edge, you should use a dough cutter to slice a wavelike pattern into the crust.', 
    answer: 'false' 
  },
  // Checkpoint 3: The Rope or Twisted Edge 02:06
  { 
    id: 'pie_cp3', 
    timestamp: 126, 
    orderIndex: 3,
    type: 'fill_blank', 
    title: 'The Rope or Twisted Edge', 
    question: 'What is the helpful "Tip" Mom Marian shared to prevent the dough from breaking while creating a rope or twisted edge?', 
    answer: 'Avoid over-twisting' 
  },
  // Checkpoint 4: Lattice and Cutouts 02:48
  { 
    id: 'pie_cp4', 
    timestamp: 168, 
    orderIndex: 4,
    type: 'multiple_choice', 
    title: 'Lattice and Cutouts', 
    question: 'When creating a lattice crust, why is it important to keep the strips of dough even?', 
    choices: [
      'To make the pie bake faster', 
      'To ensure a balanced and neat design', 
      'To save dough for the bottom crust', 
      'To prevent the filling from bubbling over'
    ], 
    answer: 'To ensure a balanced and neat design' 
  },
  // Checkpoint 5: Final Presentation 03:12
  { 
    id: 'pie_cp5', 
    timestamp: 192, 
    orderIndex: 5,
    type: 'true_false', 
    title: 'Final Presentation', 
    question: 'According to the lesson, a well-decorated pie crust should be neat, balanced, and visually appealing even before baking.', 
    answer: 'true' 
  },
];

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function VideoLessonScreen() {
  const router = useRouter();
  const { user, coins, addCoins } = useAuth();
  const { activityId, courseId, path } = useLocalSearchParams();

  const [loading,             setLoading]             = useState(true);
  const [title,               setTitle]               = useState('');
  const [videoUrl,            setVideoUrl]            = useState(null);
  const [videoId,             setVideoId]             = useState(null);
  const [checkpoints,         setCheckpoints]         = useState([]);
  const [activeCpIdx,         setActiveCpIdx]         = useState(null);
  const [answeredIds,         setAnsweredIds]         = useState([]);
  const [score,               setScore]               = useState(0);
  const [showResult,          setShowResult]          = useState(false);
  const [passed,              setPassed]              = useState(false);
  const [summary,             setSummary]             = useState(null);
  const [resolvedActivityId,  setResolvedActivityId]  = useState(null);
  const [videoDuration,       setVideoDuration]       = useState(0);
  const [currentPosSec,       setCurrentPosSec]       = useState(0);
  const [playing,             setPlaying]             = useState(false);

  const playerRef       = useRef(null);
  const scoreRef        = useRef(0);
  const shownRef        = useRef(new Set());
  const checkpointsRef  = useRef([]);
  const durationSetRef  = useRef(false);
  const finishLessonRef = useRef(null);

  useEffect(() => { checkpointsRef.current = checkpoints; }, [checkpoints]);

  // Sync checkpoints by polling YouTube player time
  useEffect(() => {
    let interval;
    if (playing && !showResult && activeCpIdx === null) {
      interval = setInterval(async () => {
        if (!playerRef.current) return;
        try {
          const currentTime = await playerRef.current.getCurrentTime();
          
          if (typeof currentTime === 'number') {
            setCurrentPosSec(currentTime);

            if (!durationSetRef.current) {
              const dur = await playerRef.current.getDuration();
              if (dur > 0) {
                durationSetRef.current = true;
                setVideoDuration(dur);
                
                const cps = checkpointsRef.current;
                const needsRecalc = cps.some(cp => cp.timestamp == null || cp.timestamp === 0);
                if (needsRecalc) {
                   const updated = cps.map((cp, idx) => {
                    if (cp.timestamp != null && cp.timestamp > 0) return cp;
                    const order = cp.orderIndex ?? (idx + 1);
                    return { ...cp, timestamp: (order / (cps.length + 1)) * dur };
                  });
                  checkpointsRef.current = updated;
                  setCheckpoints(updated);
                }
              }
            }

            const cps = checkpointsRef.current;
            for (let i = 0; i < cps.length; i++) {
              const cp = cps[i];
              if (cp.timestamp === 0 && currentTime < 0.1) continue;
              
              // Trigger checkpoint if current time has passed the timestamp
              if (!shownRef.current.has(cp.id) && currentTime >= cp.timestamp) {
                // Buffer to avoid premature triggers during video startup
                if (cp.timestamp > 0 && currentTime < 0.5) continue;

                shownRef.current.add(cp.id);
                setPlaying(false);
                if (playerRef.current) {
                  try { playerRef.current.pauseVideo(); } catch (e) {}
                }
                setActiveCpIdx(i);
                clearInterval(interval);
                break;
              }
            }
          }
        } catch (e) {
          console.log('[SyncInterval] error:', e);
        }
      }, 500); // Faster polling for better precision
    }
    return () => clearInterval(interval);
  }, [playing, showResult, activeCpIdx]);

  useEffect(() => { loadActivity(); }, [activityId, courseId]);

  const loadActivity = async () => {
    const fallbackTitle = path === 'cake' ? 'Cakes | Basic with Babish' : 'Pies | Lesson with Mom Marian';
    let id = activityId ?? courseId;

    try {
      if (!id && path) {
        const pathId = path === 'cake' ? 1 : 2;
        const pathData = await studentApi.getActivitiesByPath(pathId);
        const list = Array.isArray(pathData) ? pathData : (pathData?.data?.activities ?? []);
        id = list[0]?.activity_id ?? list[0]?.id ?? null;
      }

      if (!id) {
        setTitle(fallbackTitle);
        setLoading(false);
        return;
      }

      setResolvedActivityId(id);
      const learnData = await studentApi.getLearn(id);
      let { videoUrl: url, title: t, checkpoints: cps, activityId: apiId } = parseLean(learnData);

      if (apiId) setResolvedActivityId(apiId);
      setTitle(t || fallbackTitle);
      
      // Force correct video for pie path if missing
      if (!url && path === 'pie') {
        url = 'https://www.youtube.com/watch?v=0pL0_7kI014';
      }
      setVideoUrl(url);
      setVideoId(getYouTubeId(url));

      // For the Pie path, we force the hardcoded checkpoints to ensure accuracy
      // as per user requirement, even if API returns different/broken data.
      if (path === 'pie') {
        setCheckpoints(PIE_MAKING_CHECKPOINTS);
        checkpointsRef.current = PIE_MAKING_CHECKPOINTS;
      } else if (cps && cps.length > 0) {
        setCheckpoints(cps);
        checkpointsRef.current = cps;
      } else {
        const fallbackCps = path === 'cake' ? BREAD_MAKING_CHECKPOINTS : PIE_MAKING_CHECKPOINTS;
        setCheckpoints(fallbackCps);
        checkpointsRef.current = fallbackCps;
      }
    } catch (err) {
      setTitle(fallbackTitle);
      const fallbackCps = path === 'pie' ? PIE_MAKING_CHECKPOINTS : BREAD_MAKING_CHECKPOINTS;
      setCheckpoints(fallbackCps);
      checkpointsRef.current = fallbackCps;
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleAnswer = async (answerVal) => {
    const cp = checkpointsRef.current[activeCpIdx];
    if (!cp) return;

    let isCorrect = false;
    if (cp.checkpointId && cp.questionId) {
      try {
        const result = await studentApi.submitCheckpoint(cp.checkpointId, {
          activity_id: cp.activityId ?? resolvedActivityId,
          answers: [{ question_id: cp.questionId, given_answer: answerVal }],
        });
        const r = result?.results?.[0];
        isCorrect = r?.is_correct === 1 || r?.is_correct === true;
      } catch {
        isCorrect = checkLocal(cp, answerVal);
      }
    } else {
      isCorrect = checkLocal(cp, answerVal);
    }

    if (isCorrect) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
    }
    setAnsweredIds(prev => [...prev, cp.id]);

    // Check if next question is at the same timestamp (within 1 second)
    const nextIdx = activeCpIdx + 1;
    const nextCp  = checkpointsRef.current[nextIdx];
    
    setTimeout(() => {
      if (nextCp && Math.abs(nextCp.timestamp - cp.timestamp) < 1.5) {
        shownRef.current.add(nextCp.id);
        setActiveCpIdx(nextIdx);
      } else {
        setActiveCpIdx(null);
        setPlaying(true);
        if (playerRef.current) {
          try { playerRef.current.playVideo(); } catch (e) {}
        }
      }
    }, 800);
  };

  const finishLesson = async () => {
    const finalScore = scoreRef.current;
    let summaryData = null;
    try {
      const res = await studentApi.endActivity(resolvedActivityId);
      summaryData = res?.summary ?? res;
      setSummary(summaryData);
    } catch (err) {}

    const didPass = summaryData 
      ? (summaryData.passed === true || summaryData.passed === 1)
      : (checkpointsRef.current.length > 0 && finalScore >= Math.ceil(checkpointsRef.current.length * 0.5));

    if (didPass) {
      try {
        const uid = getUserId(user);
        const key = achKey(uid);
        const raw = await AsyncStorage.getItem(key);
        const list = raw ? JSON.parse(raw) : [];
        const achId = `lesson_complete_${resolvedActivityId ?? 'video'}`;
        const idx = list.findIndex((a) => a.id === achId);
        if (idx >= 0) {
          list[idx].count = (list[idx].count || 1) + 1;
        } else {
          list.push({ id: achId, title: 'Lesson Complete!', desc: `Successfully completed: ${title}`, count: 1, date: new Date().toISOString() });
        }
        await AsyncStorage.setItem(key, JSON.stringify(list));
        achievementsApi.unlock(achId, uid).catch(() => {});
      } catch {}
    }

    addCoins?.(1000 + (summaryData?.correct ?? finalScore) * 100);
    setPassed(didPass);
    setShowResult(true);
  };

  finishLessonRef.current = finishLesson;

  const handleRetry = () => {
    scoreRef.current = 0;
    shownRef.current = new Set();
    durationSetRef.current = false;
    setScore(0);
    setAnsweredIds([]);
    setActiveCpIdx(null);
    setShowResult(false);
    setSummary(null);
    setCurrentPosSec(0);
    setPlaying(true);
  };

  const renderQuestion = (cp) => {
    const props = { checkpoint: cp, onAnswer: handleAnswer };
    switch (cp.type) {
      case 'multiple_choice':
        return cp.choices?.length
          ? <MultipleChoice key={cp.id} {...props} />
          : <FillBlank      key={cp.id} {...props} />;
      case 'multiple_select':
        return <MultipleSelect key={cp.id} {...props} />;
      case 'true_false': return <TrueFalse key={cp.id} {...props} />;
      case 'fill_blank': return <FillBlank key={cp.id} {...props} />;
      case 'matching':   return <Matching  key={cp.id} {...props} />;
      default:           return <FillBlank key={cp.id} {...props} />;
    }
  };

  if (showResult) {
    return (
      <ResultScreen
        score={score}
        total={checkpoints.length}
        passed={passed}
        summary={summary}
        coins={coins}
        user={user}
        onRetry={handleRetry}
        onHome={() => router.replace('/dashboard')}
        resolvedActivityId={resolvedActivityId}
      />
    );
  }

  const activeCp = activeCpIdx !== null ? checkpoints[activeCpIdx] : null;
  const progress = checkpoints.length > 0 ? answeredIds.length / checkpoints.length : 0;

  return (
    <SafeAreaView style={styles.safe}>
      {/* ── Header ───────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.headerBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={24} color="#8B5E3C" />
        </TouchableOpacity>
        <Text style={styles.brandTitle}>MasterBaker</Text>
        <View style={styles.headerBtn} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#8B5E3C" />
          <Text style={styles.loadingText}>Loading lesson…</Text>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {/* ── Video Player Area ─────────────────────────── */}
          <View style={styles.videoArea}>
            <View style={styles.videoContainer}>
              {videoId ? (
                <>
                  <View 
                    style={styles.videoWrapper} 
                    pointerEvents={playing ? "none" : "auto"}
                  >
                    <YoutubePlayer
                      ref={playerRef}
                      height={210}
                      play={playing}
                      videoId={videoId}
                      initialPlayerParams={{
                        controls: true, // Use default YouTube controls
                        modestbranding: true,
                        rel: false,
                        iv_load_policy: 3,
                      }}
                      onChangeState={(state) => {
                        if (state === 'playing') setPlaying(true);
                        if (state === 'paused') setPlaying(false);
                        if (state === 'ended') finishLessonRef.current?.();
                      }}
                      onError={(e) => console.log('[YoutubePlayer] error:', e)}
                    />
                  </View>
                  
                  {/* 
                    TOUCH BLOCKER 
                    When playing, this transparent overlay covers the video.
                    This makes the video "untouchable" (no seeking/pausing) once it starts.
                    When a checkpoint is hit or video is paused, this disappears so the 
                    user can interact with the play button again.
                  */}
                  {playing && !activeCp && (
                    <View style={styles.touchBlocker} pointerEvents="auto" />
                  )}
                </>
              ) : (
                <View style={styles.videoPlaceholder}>
                  <Ionicons name="videocam-off-outline" size={44} color="#8B5E3C" />
                  <Text style={styles.placeholderText}>No video available</Text>
                </View>
              )}
            </View>

            {/* Title & Time Progress */}
            <View style={styles.videoMeta}>
              <Text style={styles.lessonTitleText}>{title}</Text>
              
              <View style={styles.timeProgressBarContainer}>
                <View style={styles.timeProgressTrack}>
                  <View 
                    style={[
                      styles.timeProgressFill, 
                      { width: `${Math.min((currentPosSec / (videoDuration || 1)) * 100, 100)}%` }
                    ]} 
                  />
                </View>
                <Text style={styles.timeLabel}>
                  {formatTime(currentPosSec)} -{formatTime(videoDuration)}
                </Text>
              </View>
            </View>
          </View>

          {/* ── Scrollable Content Area ──────────────────── */}
          <ScrollView 
            style={styles.scrollArea} 
            contentContainerStyle={styles.scrollContentInner}
            showsVerticalScrollIndicator={false}
          >
            {activeCp ? (
              <View style={styles.checkpointSection}>
                <View style={styles.checkpointCard}>
                  <Text style={styles.checkpointHeader}>Checkpoint #{activeCp.orderIndex || activeCpIdx + 1}</Text>
                  <Text style={styles.checkpointQuestion}>{activeCp.question}</Text>
                </View>
                
                <View style={styles.answerSection}>
                   {renderQuestion(activeCp)}
                </View>
              </View>
            ) : (
              <View style={styles.waitingArea}>
                <Ionicons 
                  name={playing ? "play-circle-outline" : "pause-circle-outline"} 
                  size={40} 
                  color="#E9D7C3" 
                />
                <Text style={styles.waitingText}>
                  {playing ? "Video is playing... Watch carefully!" : "Click play to start the lesson"}
                </Text>
              </View>
            )}
          </ScrollView>

          {/* ── Bottom Overall Progress ─────────────────── */}
          <View style={styles.bottomProgressArea}>
            <View style={styles.overallProgressTrack}>
              <View style={[styles.overallProgressFill, { width: `${progress * 100}%` }]} />
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FDF7F0' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  headerBtn: { width: 40, alignItems: 'center' },
  brandTitle: { 
    fontSize: 22, 
    fontWeight: '800', 
    color: '#8B5E3C', 
    fontFamily: 'serif', 
    fontStyle: 'italic' 
  },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 14, color: '#8B5E3C', fontWeight: '600' },

  // Video Area
  videoArea: { paddingHorizontal: 20, paddingTop: 10 },
  videoContainer: {
    width: '100%',
    height: 210,
    backgroundColor: '#000',
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  videoWrapper: { width: '100%', height: '100%' },
  touchBlocker: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'transparent',
    zIndex: 20,
  },
  videoPlaceholder: {
    flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5EDE0', gap: 8,
  },
  placeholderText: { color: '#8B5E3C', fontSize: 14, fontWeight: '600' },

  videoMeta: { alignItems: 'center', marginTop: 12 },
  lessonTitleText: { 
    fontSize: 18, 
    fontWeight: '800', 
    color: '#8B5E3C', 
    textAlign: 'center',
    marginBottom: 8,
  },
  
  timeProgressBarContainer: { width: '100%', alignItems: 'center', gap: 6 },
  timeProgressTrack: { 
    width: '100%', 
    height: 8, 
    backgroundColor: '#FFF', 
    borderRadius: 4, 
    borderWidth: 1, 
    borderColor: '#E9D7C3',
    overflow: 'hidden',
  },
  timeProgressFill: { height: '100%', backgroundColor: '#8B5E3C' },
  timeLabel: { fontSize: 12, color: '#8B5E3C', fontWeight: '600' },

  // Scroll Area
  scrollArea: { flex: 1, marginTop: 20 },
  scrollContentInner: { paddingHorizontal: 20, paddingBottom: 40 },

  checkpointSection: { gap: 20 },
  checkpointCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E9D7C3',
    padding: 16,
    alignItems: 'center',
    shadowColor: '#8B5E3C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  checkpointHeader: { fontSize: 15, fontWeight: '800', color: '#8B5E3C', marginBottom: 8 },
  checkpointQuestion: { 
    fontSize: 17, 
    fontWeight: '600', 
    color: '#8B5E3C', 
    textAlign: 'center', 
    lineHeight: 24 
  },

  answerSection: { width: '100%' },

  waitingArea: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  waitingText: { fontSize: 14, color: '#D2B48C', fontWeight: '600', textAlign: 'center' },

  // Bottom Progress
  bottomProgressArea: { 
    paddingHorizontal: 40, 
    paddingVertical: 20, 
    borderTopWidth: 1, 
    borderTopColor: '#E9D7C3',
    backgroundColor: '#FDF7F0',
  },
  overallProgressTrack: {
    height: 10,
    backgroundColor: '#FFF',
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#E9D7C3',
    overflow: 'hidden',
  },
  overallProgressFill: { height: '100%', backgroundColor: '#8B5E3C' },

  // Question Component Styles
  questionText: { fontSize: 15, fontWeight: '600', color: '#8B5E3C', lineHeight: 22 },
  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choiceBtn: {
    width: '47%', paddingVertical: 16, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: '#E9D7C3', backgroundColor: '#FFF', alignItems: 'center',
  },
  choiceSelected: { backgroundColor: '#F5EDE0', borderColor: '#8B5E3C' },
  choiceCorrect:  { backgroundColor: '#E8F8F0', borderColor: colors.success },
  choiceWrong:    { backgroundColor: '#FEF2F2', borderColor: colors.error },
  choiceText: { fontSize: 13, fontWeight: '700', color: '#8B5E3C', textAlign: 'center' },

  tfRow: { flexDirection: 'row', gap: 12 },
  tfBtn: {
    flex: 1, paddingVertical: 18, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: '#E9D7C3', backgroundColor: '#FFF', alignItems: 'center',
  },
  tfText: { fontSize: 17, fontWeight: '700', color: '#8B5E3C' },

  fillInput: {
    borderWidth: 1.5, borderColor: '#E9D7C3', borderRadius: radius.md,
    paddingHorizontal: 16, paddingVertical: 18, fontSize: 18,
    color: '#8B5E3C', backgroundColor: '#FFF', marginBottom: 10,
    textAlign: 'center',
    fontWeight: '700',
    borderBottomWidth: 3,
    borderBottomColor: '#8B5E3C',
  },
  feedbackText: { textAlign: 'center', fontWeight: '700', fontSize: 13, marginBottom: 8 },
  submitBtn: { backgroundColor: '#8B5E3C', borderRadius: radius.full, paddingVertical: 14, alignItems: 'center' },
  submitText: { color: '#FFF', fontWeight: '800', fontSize: 15 },

  // Result Section (Restored/Updated)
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
    width: 120, height: 120, borderRadius: 60, backgroundColor: '#8B5E3C',
    justifyContent: 'center', alignItems: 'center', marginBottom: 24,
  },
  resultScore: { fontSize: 36, fontWeight: '900', color: '#FFF' },
  achievementBadge: {
    width: '100%', flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F5EDE0', borderRadius: 12,
    padding: 12, gap: 12, marginBottom: 16,
    borderWidth: 1, borderColor: '#E9D7C3',
  },
  achIconWrap: {
    width: 48, height: 48, borderRadius: 8,
    backgroundColor: '#FFF',
    justifyContent: 'center', alignItems: 'center',
  },
  achInfo:  { flex: 1 },
  achTitle: { fontSize: 14, fontWeight: '800', color: '#8B5E3C', marginBottom: 2 },
  achDesc:  { fontSize: 12, color: '#A67C52', lineHeight: 16 },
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
  homeBtn: {
    width: '100%', backgroundColor: '#8B5E3C', borderRadius: 25,
    paddingVertical: 14, alignItems: 'center',
  },
  homeText: { color: '#FFF', fontWeight: '800', fontSize: 15 },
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
  coinImg:  { width: 18, height: 18 },
  coinText: { fontSize: 14, fontWeight: '700', color: '#8B5E3C' },
  avatarCircle: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFF',
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
    borderWidth: 1, borderColor: '#E9D7C3',
  },
  avatarImg: { width: '80%', height: '80%' },
});

