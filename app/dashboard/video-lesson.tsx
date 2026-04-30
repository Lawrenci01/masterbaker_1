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
function ResultScreen({ score, total, passed, coins, user, summary, onRetry, onHome }) {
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
          <Ionicons name="chevron-back" size={28} color={colors.brandDark} />
        </TouchableOpacity>
        <Text style={styles.brand}>MasterBaker</Text>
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
                <Ionicons name="trophy" size={20} color={colors.white} />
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

const BREAD_MAKING_CHECKPOINTS = [
  // Checkpoint 1: Major Ingredients in Baking (1:30)
  { id: 'q1', timestamp: 90, orderIndex: 1, type: 'fill_blank', title: 'Major Ingredients', question: 'According to the video, what is the most common type of flour used in bread making because of its high protein content?', answer: 'Bread Flour' },
  { id: 'q2', timestamp: 90, orderIndex: 2, type: 'multiple_choice', title: 'Major Ingredients', question: 'Which ingredient is described as providing the "sweetness" and helping the crust brown through caramelization?', choices: ['Yeast', 'Sugar', 'Salt', 'Shortening'], answer: 'Sugar' },
  { id: 'q3', timestamp: 90, orderIndex: 3, type: 'true_false', title: 'Major Ingredients', question: 'The video states that "shortening" is used to make the baked product tender and flaky.', answer: 'true' },
  
  // Checkpoint 2: Minor Ingredients and Leavening (2:40)
  { id: 'q4', timestamp: 160, orderIndex: 4, type: 'fill_blank', title: 'Minor Ingredients', question: 'What is the biological leavening agent mentioned in the video that produces carbon dioxide to make the dough rise?', answer: 'Yeast' },
  { id: 'q5', timestamp: 160, orderIndex: 5, type: 'multiple_choice', title: 'Minor Ingredients', question: 'What is the primary function of salt in the dough, as explained in the lesson?', choices: ['To make the dough rise faster', 'To provide the main structure', 'To control the rate of yeast fermentation and improve flavor', 'To add yellow color to the bread'], answer: 'To control the rate of yeast fermentation and improve flavor' },
  { id: 'q6', timestamp: 160, orderIndex: 6, type: 'true_false', title: 'Minor Ingredients', question: 'Water is the only liquid ingredient mentioned that can be used to hydrate the flour.', answer: 'false' },

  // Checkpoint 3: Tools, Equipment, and Measuring (3:50)
  { id: 'q7', timestamp: 230, orderIndex: 7, type: 'fill_blank', title: 'Tools & Equipment', question: 'What is the specific name for the cabinet-like equipment used to provide a warm, humid environment for dough fermentation?', answer: 'Proofer' },
  { id: 'q8', timestamp: 230, orderIndex: 8, type: 'multiple_choice', title: 'Tools & Equipment', question: 'When measuring dry ingredients like flour, what does the video demonstrate you should use to level off the top of the cup?', choices: ['Your finger', 'A spoon', 'A spatula or straight-edged knife', 'A measuring tape'], answer: 'A spatula or straight-edged knife' },
  { id: 'q9', timestamp: 230, orderIndex: 9, type: 'true_false', title: 'Tools & Equipment', question: '"Mise en place" is a French term shown in the video that means having all your tools and ingredients ready before you start.', answer: 'true' },

  // Checkpoint 4: Matching Ingredients (4:30)
  { 
    id: 'q10', 
    timestamp: 270, 
    orderIndex: 10,
    type: 'matching', 
    title: 'Ingredient Roles', 
    question: 'Match each ingredient to its role.',
    pairs: [
      { left: 'Flour',     right: 'Main Structure' },
      { left: 'Sugar',     right: 'Sweetness & Browning' },
      { left: 'Yeast',     right: 'Leavening Agent' },
      { left: 'Salt',      right: 'Controls Fermentation' },
      { left: 'Shortening', right: 'Tender & Flaky' },
    ]
  },
];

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
    if (playing && !showResult) {
      interval = setInterval(async () => {
        if (!playerRef.current) return;
        try {
          const currentTime = await playerRef.current.getCurrentTime();
          
          if (typeof currentTime === 'number') {
            // ALWAYS update the progress bar position
            setCurrentPosSec(currentTime);

            if (!durationSetRef.current) {
              const dur = await playerRef.current.getDuration();
              if (dur > 0) {
                durationSetRef.current = true;
                setVideoDuration(dur);
                
                // If using fallback logic (timestamp is null or 0), recalculate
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
              // Ensure we don't trigger if the timestamp is 0 unless video has actually started
              if (cp.timestamp === 0 && currentTime < 0.1) continue;
              
              if (!shownRef.current.has(cp.id) && currentTime >= cp.timestamp) {
                // Buffer to avoid premature triggers during video buffering/startup
                // Unless the checkpoint is explicitly at 0, wait for at least 0.5s
                if (cp.timestamp > 0 && currentTime < 0.5) continue;

                shownRef.current.add(cp.id);
                setPlaying(false);
                setActiveCpIdx(i);
                break;
              }
            }
          }
        } catch (e) {
          console.log('[SyncInterval] error:', e);
        }
      }, 800);
    }
    return () => clearInterval(interval);
  }, [playing, showResult]);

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
        // Pop next question immediately without resuming video
        shownRef.current.add(nextCp.id);
        setActiveCpIdx(nextIdx);
      } else {
        // Resume video automatically after answer
        setActiveCpIdx(null);
        setPlaying(true);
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
      />
    );
  }

  const activeCp = activeCpIdx !== null ? checkpoints[activeCpIdx] : null;
  const progress = checkpoints.length > 0 ? answeredIds.length / checkpoints.length : 0;

  return (
    <SafeAreaView style={styles.safe}>
      {/* ── Header ───────────────────────────────────────── */}
      <View style={styles.header}>
        {(!activeCp && !showResult) ? (
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.headerBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-back" size={28} color={colors.brandDark} />
          </TouchableOpacity>
        ) : (
          <View style={styles.headerBtn} />
        )}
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
          {/* ── Video Player ───────────────────────────────── */}
          {videoId ? (
            <View style={styles.videoWrapper}>
              <YoutubePlayer
                ref={playerRef}
                height={220}
                play={playing}
                videoId={videoId}
                onChangeState={(state) => {
                  if (state === 'playing') setPlaying(true);
                  if (state === 'paused')  setPlaying(false);
                  if (state === 'ended')   finishLessonRef.current?.();
                }}
                onError={(e) => console.log('[YoutubePlayer] error:', e)}
              />
            </View>
          ) : (
            <View style={styles.videoPlaceholder}>
              <Ionicons name="videocam-off-outline" size={44} color="#666" />
              <Text style={styles.placeholderText}>No video available</Text>
            </View>
          )}

          {/* ── Scrollable content below video ───────────── */}
          <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>

            {/* Title */}
            <Text style={styles.lessonTitle} numberOfLines={2}>{title}</Text>

            {/* Video time progress bar */}
            {videoDuration > 0 && (
              <View style={styles.videoTimeRow}>
                <View style={styles.videoTimeTrack}>
                  <View
                    style={[
                      styles.videoTimeFill,
                      { width: `${Math.min((currentPosSec / videoDuration) * 100, 100)}%` },
                    ]}
                  />
                </View>
                <Text style={styles.videoTimeLabel}>
                  {formatTime(currentPosSec)} −{formatTime(videoDuration)}
                </Text>
              </View>
            )}

            {activeCp ? (
              /* ── Inline checkpoint card ──────────────────── */
              <View style={styles.cpCard}>
                <View style={styles.cpHeaderRow}>
                  <Text style={styles.cpCardTitle}>{activeCp.title}</Text>
                  <Text style={styles.cpCountLabel}>Question {activeCpIdx + 1} / {checkpoints.length}</Text>
                </View>
                <Text style={styles.cpCardQuestion}>{activeCp.question}</Text>
                {renderQuestion(activeCp)}
              </View>
            ) : (
              /* ── Checkpoint dots (waiting state) ─────────── */
              checkpoints.length > 0 && (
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
              )
            )}

            {/* ── Checkpoint progress bar ───────────────────── */}
            {checkpoints.length > 0 && (
              <>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
                </View>
                <Text style={styles.progressLabel}>
                  {answeredIds.length} / {checkpoints.length} checkpoints
                </Text>
              </>
            )}

          </ScrollView>
        </>
      )}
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
  brand: { fontSize: 20, fontWeight: '900', color: colors.brand, letterSpacing: 1, textShadowColor: colors.brandDark, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0 },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 14, color: colors.textMuted, fontWeight: '600' },

  content:      { flex: 1 },
  contentInner: { paddingBottom: 32 },

  lessonTitle: {
    fontSize: 15, fontWeight: '700', color: colors.text,
    paddingHorizontal: spacing.md, paddingTop: 12, paddingBottom: 4,
  },

  videoTimeRow: {
    paddingHorizontal: spacing.md, paddingBottom: 12, gap: 4,
  },
  videoTimeTrack: {
    height: 6, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden',
  },
  videoTimeFill: { height: '100%', backgroundColor: colors.brand, borderRadius: 3 },
  videoTimeLabel: {
    fontSize: 11, color: colors.textMuted, fontWeight: '600', textAlign: 'center', marginTop: 3,
  },

  video: { width: '100%', height: 220 },
  videoWrapper: { width: '100%', backgroundColor: '#000' },
  videoPlaceholder: {
    width: '100%', height: 220, backgroundColor: '#111',
    justifyContent: 'center', alignItems: 'center', gap: 10,
  },
  placeholderText: { color: '#888', fontSize: 14 },

  // ── Inline checkpoint card ─────────────────────────────
  cpCard: {
    marginHorizontal: spacing.md, marginTop: 4, marginBottom: 16,
    backgroundColor: colors.white, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: colors.border,
    padding: spacing.md, gap: 10,
  },
  cpHeaderRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 8, marginBottom: 4,
  },
  cpCardTitle:    { fontSize: 13, fontWeight: '800', color: colors.brandDark, flex: 1 },
  cpCountLabel:   { fontSize: 11, fontWeight: '700', color: colors.textMuted, backgroundColor: colors.brandLight, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  cpCardQuestion: { fontSize: 15, fontWeight: '600', color: colors.text, lineHeight: 22, textAlign: 'center' },

  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 16 },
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

  // ── Questions ─────────────────────────────────────────
  questionText: { fontSize: 15, fontWeight: '600', color: colors.text, lineHeight: 22 },

  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choiceBtn: {
    width: '47%', paddingVertical: 16, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.inputBg, alignItems: 'center',
  },
  choiceSelected: { backgroundColor: colors.brandLight, borderColor: colors.brand },
  choiceCorrect:  { backgroundColor: '#E8F8F0', borderColor: colors.success },
  choiceWrong:    { backgroundColor: '#FEF2F2', borderColor: colors.error },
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

  matchWrapper: { marginTop: 10, width: '100%' },
  matchContainer: { flexDirection: 'row', gap: 12, marginTop: 16 },
  matchCol: { flex: 1, gap: 12 },
  matchItem: {
    backgroundColor: '#FFF8F0', borderWidth: 1.5, borderColor: '#E9D7C3',
    borderRadius: radius.xl, padding: 12, minHeight: 70, justifyContent: 'center',
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1, shadowRadius: 4, elevation: 2,
  },
  matchSelected: { borderColor: colors.brand, backgroundColor: colors.brandLight, borderWidth: 2 },
  matchMatched:  { borderColor: colors.success, backgroundColor: '#E8F8F0', opacity: 0.8 },
  matchText: { 
    fontSize: 13, 
    fontWeight: '700', 
    color: '#8B5E3C', 
    lineHeight: 18, 
    textAlign: 'center' 
  },
  matchingHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#8B5E3C',
    textAlign: 'center',
    marginBottom: 8,
  },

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
  achievementBadge: {
    width: '100%', flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F5EDE0', borderRadius: radius.lg,
    padding: 12, gap: 12, marginBottom: 16,
    borderWidth: 1, borderColor: 'rgba(139,94,60,0.15)',
  },
  achIconWrap: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#8B5E3C',
    justifyContent: 'center', alignItems: 'center',
  },
  achInfo:  { flex: 1 },
  achTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: 2 },
  achDesc:  { fontSize: 12, color: colors.textMuted, lineHeight: 16 },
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
