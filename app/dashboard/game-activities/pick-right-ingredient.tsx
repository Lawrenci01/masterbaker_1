// @ts-nocheck
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CoinAnimation from '../../../components/src/CoinAnimation';
import { colors, spacing, radius } from '../../../components/src/theme';
import { BrandTitle } from '../../../components/src/ui';
import { useAuth } from '../../../components/src/context/AuthContext';
import { achievementsApi } from '../../../components/src/api/progress';
import { studentApi } from '../../../components/src/api/student';
import { getAchievementIcon } from '../../../components/src/achievements';

const getUserId = (u) => u?.id ?? u?.user_id ?? u?.student_id ?? u?.uid ?? null;
const achKey    = (uid) => uid ? `userAchievements_${uid}` : 'userAchievements';

const TIMER_DURATION = 60;

const IMG = {
  coin:      require('../../../assets/images/coin.png'),
  gameCtrl:  require('../../../assets/images/game-controller.png'),
  // Thumbs
  vanilla:   require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/strawberry.png'),
  chocolate: require('../../../assets/images/ingredients/game/chocolate_cake_medium/cocoa.png'),
  blueberry: require('../../../assets/images/ingredients/game/blueberry_cake_hard/blueberry.png'),
  pumpkinPie: require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/pumpkin_puree.png'),
  applePie:  require('../../../assets/images/ingredients/game/applepie_ingredients_medium/apple.png'),
  bukoPie:   require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/young_coconut.png'),

  // Cake Easy
  ce_flour:   require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/flour.png'),
  ce_sugar:   require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/sugar.png'),
  ce_butter:  require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/butter.png'),
  ce_egg:     require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/egg.png'),
  ce_milk:    require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/milk_cream.png'),
  ce_straw:   require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/strawberry.png'),
  ce_vanilla: require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/vanilla_extract.png'),
  ce_whip:    require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/whipped_cream.png'),
  ce_xcocoa:  require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/xcocoa.png'),
  ce_xblue:   require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/xblueberry.png'),
  ce_xcin:    require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/xcinnamon.png'),
  ce_xpump:   require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/xpumpkin.png'),

  // Cake Medium
  cm_flour:   require('../../../assets/images/ingredients/game/chocolate_cake_medium/flour.png'),
  cm_sugar:   require('../../../assets/images/ingredients/game/chocolate_cake_medium/sugar.png'),
  cm_butter:  require('../../../assets/images/ingredients/game/chocolate_cake_medium/butter.png'),
  cm_egg:     require('../../../assets/images/ingredients/game/chocolate_cake_medium/egg.png'),
  cm_milk:    require('../../../assets/images/ingredients/game/chocolate_cake_medium/milk_cream.png'),
  cm_cocoa:   require('../../../assets/images/ingredients/game/chocolate_cake_medium/cocoa.png'),
  cm_bp:      require('../../../assets/images/ingredients/game/chocolate_cake_medium/baking_powder.png'),
  cm_straw:   require('../../../assets/images/ingredients/game/chocolate_cake_medium/strawberry.png'),
  cm_whip:    require('../../../assets/images/ingredients/game/chocolate_cake_medium/whipped_cream.png'),
  cm_xblue:   require('../../../assets/images/ingredients/game/chocolate_cake_medium/xblueberry.png'),
  cm_xcin:    require('../../../assets/images/ingredients/game/chocolate_cake_medium/xcinnamon.png'),
  cm_xpump:   require('../../../assets/images/ingredients/game/chocolate_cake_medium/xpumpkin_puree.png'),
  cm_xvan:    require('../../../assets/images/ingredients/game/chocolate_cake_medium/xvanilla_extract.png'),
  cm_xwchoc:  require('../../../assets/images/ingredients/game/chocolate_cake_medium/xwhite_chocolate.png'),

  // Cake Hard
  ch_flour:   require('../../../assets/images/ingredients/game/blueberry_cake_hard/flour.png'),
  ch_sugar:   require('../../../assets/images/ingredients/game/blueberry_cake_hard/sugar.png'),
  ch_butter:  require('../../../assets/images/ingredients/game/blueberry_cake_hard/butter.png'),
  ch_egg:     require('../../../assets/images/ingredients/game/blueberry_cake_hard/egg.png'),
  ch_milk:    require('../../../assets/images/ingredients/game/blueberry_cake_hard/milk_cream.png'),
  ch_blue:    require('../../../assets/images/ingredients/game/blueberry_cake_hard/blueberry.png'),
  ch_bp:      require('../../../assets/images/ingredients/game/blueberry_cake_hard/baking_powder.png'),
  ch_fc:      require('../../../assets/images/ingredients/game/blueberry_cake_hard/food_coloring.png'),
  ch_whip:    require('../../../assets/images/ingredients/game/blueberry_cake_hard/whipped_cream.png'),
  ch_xcin:    require('../../../assets/images/ingredients/game/blueberry_cake_hard/xcinnamon.png'),
  ch_xcocoa:  require('../../../assets/images/ingredients/game/blueberry_cake_hard/xcocoa.png'),
  ch_xnut:    require('../../../assets/images/ingredients/game/blueberry_cake_hard/xnutmeg.png'),
  ch_xpump:   require('../../../assets/images/ingredients/game/blueberry_cake_hard/xpumpkin_puree.png'),
  ch_xstraw:  require('../../../assets/images/ingredients/game/blueberry_cake_hard/xstrawberry.png'),

  // Pie Easy
  pe_pumpkin: require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/pumpkin_puree.png'),
  pe_milk:    require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/milk.png'),
  pe_egg:     require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/egg.png'),
  pe_cin:     require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/cinnamon.png'),
  pe_xapple:  require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/apple.png'),
  pe_xcheese: require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/cheese.png'),
  pe_xchoc:   require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/chocolate.png'),

  // Pie Medium
  pm_apple:   require('../../../assets/images/ingredients/game/applepie_ingredients_medium/apple.png'),
  pm_crust:   require('../../../assets/images/ingredients/game/applepie_ingredients_medium/pie_crust.png'),
  pm_sugar:   require('../../../assets/images/ingredients/game/applepie_ingredients_medium/sugar.png'),
  pm_cin:     require('../../../assets/images/ingredients/game/applepie_ingredients_medium/cinnamon.png'),
  pm_lemon:   require('../../../assets/images/ingredients/game/applepie_ingredients_medium/lemon.png'),
  pm_corn:    require('../../../assets/images/ingredients/game/applepie_ingredients_medium/cornstarch.png'),
  pm_butter:  require('../../../assets/images/ingredients/game/applepie_ingredients_medium/butter.png'),
  pm_xcheese: require('../../../assets/images/ingredients/game/applepie_ingredients_medium/cheese.png'),
  pm_xcoco:   require('../../../assets/images/ingredients/game/applepie_ingredients_medium/coconut.png'),
  pm_xpump:   require('../../../assets/images/ingredients/game/applepie_ingredients_medium/pumpkin_puree.png'),
  pm_xfrost:  require('../../../assets/images/ingredients/game/applepie_ingredients_medium/vanilla_frosting.png'),

  // Pie Hard
  ph_coconut: require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/young_coconut.png'),
  ph_milk:    require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/coconut_milk_water.png'),
  ph_cond:    require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/condensed_milk.png'),
  ph_sugar:   require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/sugar.png'),
  ph_corn:    require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/constarch.png'),
  ph_butter:  require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/butter.png'),
  ph_egg:     require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/egg.png'),
  ph_crust:   require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/pie_crust.png'),
  ph_xapple:  require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/apple.png'),
  ph_xchoc:   require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/chocolate.png'),
  ph_xcin:    require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/cinnamon.png'),
  ph_xpump:   require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/pumpkin_puree.png'),
  ph_xstraw:  require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/strawberries.png'),
  ph_xvan:    require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/vanilla_extract.png'),
};

const GAME_BASE_ID = 'pick_right_ingredient';

const CAKE_LEVELS = [
  { id: 'strawberry', label: 'VANILLA STRAWBERRY CAKE', difficulty: 'Easy',   diffColor: '#4CAF82', thumb: IMG.vanilla },
  { id: 'chocolate',  label: 'CHOCOLATE CAKE',          difficulty: 'Medium', diffColor: '#F59E0B', thumb: IMG.chocolate },
  { id: 'blueberry',  label: 'BLUEBERRY CAKE',          difficulty: 'Hard',   diffColor: '#E05252', thumb: IMG.blueberry },
];

const PIE_LEVELS = [
  { id: 'strawberry', label: 'PUMPKIN PIE', difficulty: 'Easy',   diffColor: '#4CAF82', thumb: IMG.pumpkinPie },
  { id: 'chocolate',  label: 'APPLE PIE',   difficulty: 'Medium', diffColor: '#F59E0B', thumb: IMG.applePie },
  { id: 'blueberry',  label: 'BUKO PIE',    difficulty: 'Hard',   diffColor: '#E05252', thumb: IMG.bukoPie },
];

const INGREDIENTS = [
  // Cake Easy
  { key: 'ce_flour',   label: 'Flour',           img: IMG.ce_flour },
  { key: 'ce_sugar',   label: 'Sugar',           img: IMG.ce_sugar },
  { key: 'ce_butter',  label: 'Butter',          img: IMG.ce_butter },
  { key: 'ce_egg',     label: 'Egg',             img: IMG.ce_egg },
  { key: 'ce_milk',    label: 'Milk/Cream',      img: IMG.ce_milk },
  { key: 'ce_straw',   label: 'Strawberry',      img: IMG.ce_straw },
  { key: 'ce_vanilla', label: 'Vanilla Extract', img: IMG.ce_vanilla },
  { key: 'ce_whip',    label: 'Whipped Cream',   img: IMG.ce_whip },
  { key: 'ce_xcocoa',  label: 'Cocoa',           img: IMG.ce_xcocoa },
  { key: 'ce_xblue',   label: 'Blueberry',       img: IMG.ce_xblue },
  { key: 'ce_xcin',    label: 'Cinnamon',        img: IMG.ce_xcin },
  { key: 'ce_xpump',   label: 'Pumpkin',         img: IMG.ce_xpump },

  // Cake Medium
  { key: 'cm_flour',   label: 'Flour',           img: IMG.cm_flour },
  { key: 'cm_sugar',   label: 'Sugar',           img: IMG.cm_sugar },
  { key: 'cm_butter',  label: 'Butter',          img: IMG.cm_butter },
  { key: 'cm_egg',     label: 'Egg',             img: IMG.cm_egg },
  { key: 'cm_milk',    label: 'Milk/Cream',      img: IMG.cm_milk },
  { key: 'cm_cocoa',   label: 'Cocoa',           img: IMG.cm_cocoa },
  { key: 'cm_bp',      label: 'Baking Powder',   img: IMG.cm_bp },
  { key: 'cm_straw',   label: 'Strawberry',      img: IMG.cm_straw },
  { key: 'cm_whip',    label: 'Whipped Cream',   img: IMG.cm_whip },
  { key: 'cm_xblue',   label: 'Blueberry',       img: IMG.cm_xblue },
  { key: 'cm_xcin',    label: 'Cinnamon',        img: IMG.cm_xcin },
  { key: 'cm_xpump',   label: 'Pumpkin',         img: IMG.cm_xpump },
  { key: 'cm_xvan',    label: 'Vanilla Extract', img: IMG.cm_xvan },
  { key: 'cm_xwchoc',  label: 'White Chocolate', img: IMG.cm_xwchoc },

  // Cake Hard
  { key: 'ch_flour',   label: 'Flour',           img: IMG.ch_flour },
  { key: 'ch_sugar',   label: 'Sugar',           img: IMG.ch_sugar },
  { key: 'ch_butter',  label: 'Butter',          img: IMG.ch_butter },
  { key: 'ch_egg',     label: 'Egg',             img: IMG.ch_egg },
  { key: 'ch_milk',    label: 'Milk/Cream',      img: IMG.ch_milk },
  { key: 'ch_blue',    label: 'Blueberry',       img: IMG.ch_blue },
  { key: 'ch_bp',      label: 'Baking Powder',   img: IMG.ch_bp },
  { key: 'ch_fc',      label: 'Food Coloring',   img: IMG.ch_fc },
  { key: 'ch_whip',    label: 'Whipped Cream',   img: IMG.ch_whip },
  { key: 'ch_xcin',    label: 'Cinnamon',        img: IMG.ch_xcin },
  { key: 'ch_xcocoa',  label: 'Cocoa',           img: IMG.ch_xcocoa },
  { key: 'ch_xnut',    label: 'Nutmeg',          img: IMG.ch_xnut },
  { key: 'ch_xpump',   label: 'Pumpkin',         img: IMG.ch_xpump },
  { key: 'ch_xstraw',  label: 'Strawberry',      img: IMG.ch_xstraw },

  // Pie Easy
  { key: 'pe_pumpkin', label: 'Pumpkin',         img: IMG.pe_pumpkin },
  { key: 'pe_milk',    label: 'Milk',            img: IMG.pe_milk },
  { key: 'pe_egg',     label: 'Egg',             img: IMG.pe_egg },
  { key: 'pe_cin',     label: 'Cinnamon',        img: IMG.pe_cin },
  { key: 'pe_xapple',  label: 'Apple',           img: IMG.pe_xapple },
  { key: 'pe_xcheese', label: 'Cheese',          img: IMG.pe_xcheese },
  { key: 'pe_xchoc',   label: 'Chocolate',       img: IMG.pe_xchoc },

  // Pie Medium
  { key: 'pm_apple',   label: 'Apple',           img: IMG.pm_apple },
  { key: 'pm_crust',   label: 'Crust',           img: IMG.pm_crust },
  { key: 'pm_sugar',   label: 'Sugar',           img: IMG.pm_sugar },
  { key: 'pm_cin',     label: 'Cinnamon',        img: IMG.pm_cin },
  { key: 'pm_lemon',   label: 'Lemon',           img: IMG.pm_lemon },
  { key: 'pm_corn',    label: 'Cornstarch',      img: IMG.pm_corn },
  { key: 'pm_butter',  label: 'Butter',          img: IMG.pm_butter },
  { key: 'pm_xcheese', label: 'Cheese',          img: IMG.pm_xcheese },
  { key: 'pm_xcoco',   label: 'Coconut',         img: IMG.pm_xcoco },
  { key: 'pm_xpump',   label: 'Pumpkin',         img: IMG.pm_xpump },
  { key: 'pm_xfrost',  label: 'Frosting',        img: IMG.pm_xfrost },

  // Pie Hard
  { key: 'ph_coconut', label: 'Young Coconut',   img: IMG.ph_coconut },
  { key: 'ph_milk',    label: 'Coconut Milk',    img: IMG.ph_milk },
  { key: 'ph_cond',    label: 'Condensed Milk',  img: IMG.ph_cond },
  { key: 'ph_sugar',   label: 'Sugar',           img: IMG.ph_sugar },
  { key: 'ph_corn',    label: 'Cornstarch',      img: IMG.ph_corn },
  { key: 'ph_butter',  label: 'Butter',          img: IMG.ph_butter },
  { key: 'ph_egg',     label: 'Egg',             img: IMG.ph_egg },
  { key: 'ph_crust',   label: 'Crust',           img: IMG.ph_crust },
  { key: 'ph_xapple',  label: 'Apple',           img: IMG.ph_xapple },
  { key: 'ph_xchoc',   label: 'Chocolate',       img: IMG.ph_xchoc },
  { key: 'ph_xcin',    label: 'Cinnamon',        img: IMG.ph_xcin },
  { key: 'ph_xpump',   label: 'Pumpkin',         img: IMG.ph_xpump },
  { key: 'ph_xstraw',  label: 'Strawberry',      img: IMG.ph_xstraw },
  { key: 'ph_xvan',    label: 'Vanilla Extract', img: IMG.ph_xvan },
];

const CAKE_LEVEL_DATA = {
  strawberry: {
    id: 'strawberry',
    title: 'VANILLA STRAWBERRY CAKE',
    thumb: IMG.vanilla,
    correct: ['ce_flour', 'ce_sugar', 'ce_butter', 'ce_egg', 'ce_milk', 'ce_straw', 'ce_vanilla', 'ce_whip'],
    pool: ['ce_flour', 'ce_sugar', 'ce_butter', 'ce_egg', 'ce_milk', 'ce_straw', 'ce_vanilla', 'ce_whip', 'ce_xcocoa', 'ce_xblue', 'ce_xcin', 'ce_xpump'],
    achievement: { id: 'cake_novice', title: 'Cake Novice', desc: 'Perfect score on Vanilla Strawberry Cake' },
  },
  chocolate: {
    id: 'chocolate',
    title: 'CHOCOLATE CAKE',
    thumb: IMG.chocolate,
    correct: ['cm_flour', 'cm_sugar', 'cm_butter', 'cm_egg', 'cm_milk', 'cm_cocoa', 'cm_bp', 'cm_straw', 'cm_whip'],
    pool: ['cm_flour', 'cm_sugar', 'cm_butter', 'cm_egg', 'cm_milk', 'cm_cocoa', 'cm_bp', 'cm_straw', 'cm_whip', 'cm_xblue', 'cm_xcin', 'cm_xpump', 'cm_xvan', 'cm_xwchoc'],
    achievement: { id: 'choc_lover', title: 'Choco Lover', desc: 'Perfect score on Chocolate Cake' },
  },
  blueberry: {
    id: 'blueberry',
    title: 'BLUEBERRY CAKE',
    thumb: IMG.blueberry,
    correct: ['ch_flour', 'ch_sugar', 'ch_butter', 'ch_egg', 'ch_milk', 'ch_blue', 'ch_bp', 'ch_fc', 'ch_whip'],
    pool: ['ch_flour', 'ch_sugar', 'ch_butter', 'ch_egg', 'ch_milk', 'ch_blue', 'ch_bp', 'ch_fc', 'ch_whip', 'ch_xcin', 'ch_xcocoa', 'ch_xnut', 'ch_xpump', 'ch_xstraw'],
    achievement: { id: 'berry_master', title: 'Berry Master', desc: 'Perfect score on Blueberry Cake' },
  },
};

const PIE_LEVEL_DATA = {
  strawberry: {
    id: 'strawberry',
    title: 'PUMPKIN PIE',
    thumb: IMG.pumpkinPie,
    correct: ['pe_pumpkin', 'pe_milk', 'pe_egg', 'pe_cin'],
    pool: ['pe_pumpkin', 'pe_milk', 'pe_egg', 'pe_cin', 'pe_xapple', 'pe_xcheese', 'pe_xchoc'],
    achievement: { id: 'ingredient_master', title: 'Ingredient Master', desc: 'Finish a round with 100% accuracy' },
  },
  chocolate: {
    id: 'chocolate',
    title: 'APPLE PIE',
    thumb: IMG.applePie,
    correct: ['pm_apple', 'pm_crust', 'pm_sugar', 'pm_cin', 'pm_lemon', 'pm_corn', 'pm_butter'],
    pool: ['pm_apple', 'pm_crust', 'pm_sugar', 'pm_cin', 'pm_lemon', 'pm_corn', 'pm_butter', 'pm_xcheese', 'pm_xcoco', 'pm_xpump', 'pm_xfrost'],
    achievement: { id: 'flavor_expert', title: 'Flavor Expert', desc: 'Perfect score on Apple Pie' },
  },
  blueberry: {
    id: 'blueberry',
    title: 'BUKO PIE',
    thumb: IMG.bukoPie,
    correct: ['ph_coconut', 'ph_milk', 'ph_cond', 'ph_sugar', 'ph_corn', 'ph_butter', 'ph_egg', 'ph_crust'],
    pool: ['ph_coconut', 'ph_milk', 'ph_cond', 'ph_sugar', 'ph_corn', 'ph_butter', 'ph_egg', 'ph_crust', 'ph_xapple', 'ph_xchoc', 'ph_xcin', 'ph_xpump', 'ph_xstraw', 'ph_xvan'],
    achievement: { id: 'master_baker', title: 'Master Baker', desc: 'Perfect score on Buko Pie' },
  },
};

// ── Level Select ──────────────────────────────────────────────────────────────
function LevelSelect({ onSelectLevel, onTimeAttack, unlockedLevels, levels }) {
  return (
    <ScrollView contentContainerStyle={styles.levelContainer} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionTitle}>Pick the Right Ingredient</Text>
      <Text style={styles.levelsLabel}>LEVELS</Text>
      {levels.map((l, idx) => {
        const isUnlocked = idx === 0 || unlockedLevels.includes(l.id);
        return (
          <TouchableOpacity
            key={l.id}
            style={[styles.levelRow, !isUnlocked && styles.levelRowLocked]}
            onPress={() =>
              isUnlocked
                ? onSelectLevel(l.id)
                : Alert.alert('Level Locked', 'Perfectly complete the previous level to unlock this one!')
            }
            activeOpacity={isUnlocked ? 0.82 : 1}
          >
            <Image source={l.thumb} style={[styles.levelThumb, !isUnlocked && { opacity: 0.4 }]} resizeMode="cover" />
            <View style={styles.levelInfo}>
              <Text style={[styles.levelName, !isUnlocked && { color: colors.textMuted }]}>{l.label}</Text>
              <Text style={[styles.levelDiff, { color: isUnlocked ? l.diffColor : colors.textMuted }]}>
                {l.difficulty}
              </Text>
              <Text style={styles.levelPts}>⭐ 100 pts/correct ingredient</Text>
            </View>
            {!isUnlocked && (
              <View style={styles.lockIconBox}>
                <Ionicons name="lock-closed" size={20} color={colors.textMuted} />
              </View>
            )}
          </TouchableOpacity>
        );
      })}

      <TouchableOpacity style={styles.timeAttackBtn} onPress={onTimeAttack}>
        <Ionicons name="timer-outline" size={20} color={colors.brandDark} />
        <View>
          <Text style={styles.timeAttackText}>TIME ATTACK</Text>
          <Text style={styles.timeAttackSub}>150 pts/correct · {TIMER_DURATION}s limit</Text>
        </View>
      </TouchableOpacity>
      <Text style={styles.penaltyNote}>⚠️ Try Again deducts 50% of points earned</Text>
    </ScrollView>
  );
}

// ── Game Result ───────────────────────────────────────────────────────────────
function GameResult({ score, total, isPerfect, levelData, pointsEarned, timedOut, onNext, onRetry, onHome, levels }) {
  return (
    <View style={styles.resultContainer}>
      <View style={styles.resultCard}>
        <Ionicons
          name={isPerfect ? 'trophy' : timedOut ? 'time' : 'star-half'}
          size={64}
          color={isPerfect ? '#F59E0B' : timedOut ? colors.error : colors.brand}
          style={{ marginBottom: 16 }}
        />
        <Text style={styles.resultTitle}>
          {isPerfect ? 'PERFECT!' : timedOut ? "TIME'S UP!" : 'Good Effort!'}
        </Text>
        <Text style={styles.resultScore}>Score: {score} / {total}</Text>

        <View style={styles.pointsBox}>
          <Image source={IMG.coin} style={styles.pointsCoin} />
          <Text style={styles.pointsLabel}>Points Earned:</Text>
          <Text style={styles.pointsValue}>{pointsEarned}</Text>
        </View>

        <Text style={styles.resultSub}>
          {timedOut
            ? "Time ran out! Try again to earn points."
            : isPerfect
            ? 'You unlocked the next level and earned an achievement!'
            : 'Get every ingredient right to unlock the next level.'}
        </Text>

        <View style={styles.resultActions}>
          {isPerfect ? (
            <>
              {levels.findIndex((l) => l.id === levelData.id) < levels.length - 1 && (
                <TouchableOpacity style={[styles.actionBtn, styles.btnNext]} onPress={() => onNext('next')}>
                  <Text style={styles.actionBtnText}>Next Level</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={[styles.actionBtn, styles.btnHome]} onPress={onHome}>
                <Text style={styles.actionBtnText}>Go Back Home</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity style={[styles.actionBtn, styles.btnRetry]} onPress={onRetry}>
                <Text style={styles.actionBtnText}>Try Again  (-50% pts)</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, styles.btnHome]} onPress={onHome}>
                <Text style={styles.actionBtnText}>Go Back Home</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

// ── GamePlay ──────────────────────────────────────────────────────────────────
function GamePlay({ levelId, onBack, onComplete, isTimeAttack, path }) {
  const data = path === 'pie' ? PIE_LEVEL_DATA[levelId] : CAKE_LEVEL_DATA[levelId];
  const [shuffledPool, setShuffledPool] = useState([]);
  const [selected,     setSelected]     = useState([]);
  const [submitted,    setSubmitted]    = useState(false);
  const [timeLeft,     setTimeLeft]     = useState(isTimeAttack ? TIMER_DURATION : null);
  const gameFinishedRef = useRef(false);

  useEffect(() => {
    setShuffledPool([...data.pool].sort(() => Math.random() - 0.5));
    setSelected([]);
    setSubmitted(false);
    gameFinishedRef.current = false;
  }, [levelId]);

  useEffect(() => {
    if (timeLeft === null) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!gameFinishedRef.current) {
            gameFinishedRef.current = true;
            onComplete(0, data.correct.length, false, data, true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timeLeft === null]);

  const toggle = (key) => {
    if (submitted || gameFinishedRef.current) return;
    setSelected((s) => s.includes(key) ? s.filter((x) => x !== key) : [...s, key]);
  };

  const checkAnswer = () => {
    if (submitted || gameFinishedRef.current) return;
    gameFinishedRef.current = true;
    const correctCount = data.correct.filter((k) => selected.includes(k)).length;
    const wrongCount   = selected.filter((k) => !data.correct.includes(k)).length;
    const isPerfect    = correctCount === data.correct.length && wrongCount === 0;
    const finalScore   = Math.max(0, correctCount - wrongCount);
    setSubmitted(true);
    onComplete(finalScore, data.correct.length, isPerfect, data, false);
  };

  const getCardStyle = (key) => {
    const sel       = selected.includes(key);
    const isCorrect = data.correct.includes(key);
    if (submitted) {
      if (sel && isCorrect)  return [styles.ingredientCard, styles.cardCorrect];
      if (sel && !isCorrect) return [styles.ingredientCard, styles.cardWrong];
      if (!sel && isCorrect) return [styles.ingredientCard, styles.cardMissed];
      return styles.ingredientCard;
    }
    return sel ? [styles.ingredientCard, styles.cardSelected] : styles.ingredientCard;
  };

  const getLabelStyle = (key) =>
    selected.includes(key) ? styles.labelWhite : styles.ingredientLabel;

  const timerColor = timeLeft !== null && timeLeft <= 10 ? colors.error : colors.brandDark;

  return (
    <ScrollView contentContainerStyle={styles.gameContent} showsVerticalScrollIndicator={false}>
      {timeLeft !== null && (
        <View style={styles.timerBar}>
          <Ionicons name="timer" size={16} color={timerColor} />
          <Text style={[styles.timerText, { color: timerColor }]}>{timeLeft}s</Text>
          <View style={styles.timerTrack}>
            <View
              style={[
                styles.timerFill,
                { width: `${(timeLeft / TIMER_DURATION) * 100}%`, backgroundColor: timerColor },
              ]}
            />
          </View>
        </View>
      )}

      <Text style={styles.gameTitle}>Pick the Right Ingredient</Text>

      <View style={styles.recipeCard}>
        <Image source={data.thumb} style={styles.recipeImage} resizeMode="cover" />
        <View style={styles.recipeLabelBox}>
          <Text style={styles.recipeTitle}>{data.title}</Text>
        </View>
      </View>

      <Text style={styles.instruction}>Tap all the correct ingredients for this pastry:</Text>

      <View style={styles.ingredientGrid}>
        {shuffledPool.map((key) => {
          const ing = INGREDIENTS.find((i) => i.key === key);
          if (!ing) return null;
          return (
            <TouchableOpacity
              key={key}
              style={getCardStyle(key)}
              onPress={() => toggle(key)}
              activeOpacity={0.8}
            >
              <Image source={ing.img} style={styles.ingredientImg} resizeMode="contain" />
              <Text style={getLabelStyle(key)} numberOfLines={1}>{ing.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.infoBar}>
        <Text style={styles.infoBarText}>
          {isTimeAttack
            ? '✅ Correct = 150 pts each   |   ❌ Wrong = 0 pts'
            : '✅ Correct = 100 pts each   |   ❌ Wrong = 0 pts'}
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.submitBtn, submitted && { backgroundColor: '#8A8A8A' }]}
        onPress={checkAnswer}
        disabled={submitted}
      >
        <Text style={styles.submitText}>Submit Answer</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

// ── Bottom Nav ────────────────────────────────────────────────────────────────
function BottomNav({ router, activeTab }) {
  const { profileImage } = useAuth();
  return (
    <View style={styles.bottomNav}>
      <TouchableOpacity
        style={[styles.navItem, activeTab === 'games' && styles.navActive]}
        onPress={() => router.push('/dashboard/game-activities')}
      >
        <Image source={IMG.gameCtrl} style={styles.navGameImg} resizeMode="contain" />
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.navItem, activeTab === 'leaderboard' && styles.navActive]}
        onPress={() => router.push('/dashboard/leaderboard')}
      >
        <MaterialCommunityIcons name="podium" size={28} color={colors.brandDark} />
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.navItem, activeTab === 'profile' && styles.navActive]}
        onPress={() => router.push('/dashboard/profile')}
      >
        {profileImage ? (
          <View style={styles.navAvatarWrap}>
            <Image source={{ uri: profileImage }} style={styles.navAvatarImg} />
          </View>
        ) : (
          <Ionicons name="person-circle" size={32} color={colors.brandDark} />
        )}
      </TouchableOpacity>
    </View>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────
export default function PickRightIngredientScreen() {
  const router = useRouter();
  const { path, timeAttack: timeAttackParam } = useLocalSearchParams();
  const { user, loading: authLoading, coins, addCoins, gameProgress, unlockLevel } = useAuth();

  const [selectedLevel,    setSelectedLevel]    = useState(null);
  const [result,           setSelectedResult]   = useState(null);
  const [achievementPopup, setAchievementPopup] = useState(null);
  const [coinAnimKey,      setCoinAnimKey]      = useState(0);
  const [showCoinAnim,     setShowCoinAnim]     = useState(false);
  const [isTimeAttack,     setIsTimeAttack]     = useState(timeAttackParam === 'true');
  const [retryCount,       setRetryCount]       = useState(0);

  const gameId = `${GAME_BASE_ID}_${path || 'cake'}`;
  const unlocked = gameProgress[gameId] || [];
  const levels   = path === 'pie' ? PIE_LEVELS : CAKE_LEVELS;

  if (authLoading) return null;

  const handleComplete = (score, total, isPerfect, levelData, timedOut = false) => {
    const basePoints    = isTimeAttack ? (timedOut ? 0 : score * 150) : score * 100;
    const pointsEarned  = Math.floor(basePoints * (retryCount > 0 ? 0.5 : 1));
    addCoins(pointsEarned);

    // PERSIST TO DATABASE
    studentApi.submitGameResult({
      game_type: 'pick_right_ingredient',
      path: path || 'cake',
      level: levelData.id,
      score: score,
      total: total,
      is_perfect: isPerfect,
      is_time_attack: isTimeAttack,
      attempt_number: retryCount + 1,
      points_earned: pointsEarned
    }).catch(err => console.log('Failed to save game session:', err));

    if (isPerfect) {
      const currentIdx = levels.findIndex((l) => l.id === levelData.id);
      if (currentIdx !== -1 && currentIdx < levels.length - 1) {
        unlockLevel(gameId, levels[currentIdx + 1].id);
      } else if (currentIdx === levels.length - 1) {
        const pathSuffix = path === 'pie' ? '_pie' : '_cake';
        unlockLevel('games_list', `pick_right_ingredient${pathSuffix}`);
      }

      const ach = levelData.achievement;
      if (ach) {
        const uid = getUserId(user);
        const key = achKey(uid);
        AsyncStorage.getItem(key)
          .then((stored) => {
            const existing = stored ? JSON.parse(stored) : [];
            const idx = existing.findIndex((a) => a.id === ach.id);
            if (idx >= 0) {
              existing[idx].count = (existing[idx].count || 1) + 1;
              existing[idx].date  = new Date().toISOString();
            } else {
              existing.push({ ...ach, count: 1, date: new Date().toISOString() });
            }
            return AsyncStorage.setItem(key, JSON.stringify(existing));
          })
          .catch(() => {});
        achievementsApi.unlock(ach.id, getUserId(user)).catch(() => {});
        setAchievementPopup(ach);
      }
    }

    // Save result to backend
    studentApi.submitGameResult({
      game_type:     'pick_right_ingredient',
      path:          path || 'cake',
      level:         levelData.id,
      score,
      total,
      is_perfect:    isPerfect,
      points_earned: pointsEarned,
      is_time_attack: isTimeAttack,
    }).catch(() => {});

    setSelectedResult({ score, total, isPerfect, levelData, pointsEarned, timedOut });
    setShowCoinAnim(pointsEarned > 0);
    if (pointsEarned > 0) setCoinAnimKey((k) => k + 1);
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Achievement modal */}
      <Modal visible={!!achievementPopup} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.achievementCard}>
            <Image source={getAchievementIcon(achievementPopup?.id)} style={{ width: 80, height: 80, marginBottom: 12 }} resizeMode="contain" />
            <Text style={styles.achPopupTitle}>Achievement Unlocked!</Text>
            <Text style={styles.achPopupName}>{achievementPopup?.title}</Text>
            <Text style={styles.achPopupDesc}>{achievementPopup?.desc}</Text>
            <TouchableOpacity style={styles.achPopupBtn} onPress={() => setAchievementPopup(null)}>
              <Text style={styles.achPopupBtnText}>Awesome!</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() =>
            result ? setSelectedResult(null) : selectedLevel ? setSelectedLevel(null) : router.back()
          }
          style={styles.headerBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={28} color={colors.brandDark} />
        </TouchableOpacity>
        <BrandTitle />
        <View style={styles.headerRight}>
          <View style={styles.coinBadge}>
            <Image source={IMG.coin} style={styles.coinImg} />
            <Text style={styles.coinText}>{coins}</Text>
          </View>
          <TouchableOpacity
            style={styles.headerBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={() => router.push('/dashboard/settings')}
          >
            <Ionicons name="settings-outline" size={24} color={colors.brandDark} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {result ? (
          <GameResult
            {...result}
            levels={levels}
            onNext={() => {
              const currentIdx = levels.findIndex((l) => l.id === result.levelData.id);
              setSelectedResult(null);
              setSelectedLevel(levels[currentIdx + 1].id);
              setRetryCount(0);
            }}
            onRetry={() => { setRetryCount((r) => r + 1); setSelectedResult(null); }}
            onHome={() => router.replace('/dashboard')}
          />
        ) : selectedLevel ? (
          <GamePlay
            levelId={selectedLevel}
            onBack={() => setSelectedLevel(null)}
            onComplete={handleComplete}
            isTimeAttack={isTimeAttack}
            path={path}
          />
        ) : (
          <LevelSelect
            onSelectLevel={(id) => { setSelectedLevel(id); setRetryCount(0); }}
            onTimeAttack={() => { setIsTimeAttack(true); setSelectedLevel(levels[0]?.id ?? 'strawberry'); setRetryCount(0); }}
            unlockedLevels={unlocked}
            levels={levels}
          />
        )}
      </View>

      {!selectedLevel && !result && <BottomNav router={router} activeTab="games" />}

      {showCoinAnim && (
        <CoinAnimation key={coinAnimKey} onFinish={() => setShowCoinAnim(false)} />
      )}
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  headerBtn: { width: 36, alignItems: 'center' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  coinBadge: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.brandLight,
    borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 4, gap: 4,
    borderWidth: 1, borderColor: colors.border,
  },
  coinImg: { width: 18, height: 18 },
  coinText: { fontSize: 13, fontWeight: '700', color: colors.brandDark },

  levelContainer: { padding: spacing.md, paddingBottom: 32 },
  sectionTitle: { fontSize: 22, fontWeight: '800', color: colors.brandDark, marginBottom: 6, textAlign: 'center' },
  levelsLabel:  { fontSize: 12, fontWeight: '800', color: colors.textMuted, letterSpacing: 1.5, marginBottom: 12, textAlign: 'center' },
  levelRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white,
    borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.border,
    marginBottom: 10, overflow: 'hidden', paddingRight: 12,
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  levelRowLocked: { backgroundColor: '#F5F5F5' },
  levelThumb: { width: 80, height: 80, backgroundColor: '#F5EDE0' },
  levelInfo: { flex: 1, paddingHorizontal: 14, gap: 2 },
  levelName: { fontSize: 14, fontWeight: '800', color: colors.text, letterSpacing: 0.3 },
  levelDiff: { fontSize: 13, fontWeight: '600', fontStyle: 'italic' },
  levelPts:  { fontSize: 11, color: colors.brand, fontWeight: '600', marginTop: 2 },
  lockIconBox: { width: 32, alignItems: 'center' },
  timeAttackBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    borderRadius: radius.full, borderWidth: 2, borderColor: colors.brandDark,
    paddingVertical: 16, marginTop: 12, backgroundColor: 'transparent',
  },
  timeAttackText: { fontSize: 16, fontWeight: '800', color: colors.brandDark, letterSpacing: 1 },
  timeAttackSub:  { fontSize: 11, color: colors.textMuted, textAlign: 'center', marginTop: 2 },
  penaltyNote: { fontSize: 12, color: colors.textMuted, fontStyle: 'italic', textAlign: 'center', marginTop: 12 },

  gameContent: { padding: spacing.md, paddingBottom: 40 },
  timerBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.white, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 16,
  },
  timerText:  { fontSize: 15, fontWeight: '800', minWidth: 32 },
  timerTrack: { flex: 1, height: 8, backgroundColor: colors.border, borderRadius: 4, overflow: 'hidden' },
  timerFill:  { height: '100%', borderRadius: 4 },

  gameTitle: { fontSize: 20, fontWeight: '800', color: colors.brandDark, textAlign: 'center', marginBottom: 16 },
  recipeCard: {
    borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.border,
    height: 190, marginBottom: 14, overflow: 'hidden', backgroundColor: colors.white,
  },
  recipeImage: { width: '100%', height: '100%' },
  recipeLabelBox: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(61,43,26,0.75)', paddingVertical: 10, paddingHorizontal: 14,
  },
  recipeTitle: { fontSize: 14, fontWeight: '800', color: '#fff', textAlign: 'center', letterSpacing: 0.5 },
  instruction: { fontSize: 13, color: colors.textMuted, fontStyle: 'italic', textAlign: 'center', marginBottom: 14 },

  ingredientGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14, justifyContent: 'flex-start' },
  ingredientCard: {
    width: '31%', backgroundColor: colors.white, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: colors.border, paddingVertical: 12, paddingHorizontal: 4,
    alignItems: 'center', gap: 4,
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
    marginBottom: 4,
  },
  cardSelected: { backgroundColor: colors.brandDark, borderColor: colors.brandDark },
  cardCorrect:  { backgroundColor: colors.success,   borderColor: colors.success },
  cardWrong:    { backgroundColor: colors.error,     borderColor: colors.error },
  cardMissed:   { backgroundColor: '#F59E0B',        borderColor: '#F59E0B' },
  ingredientImg: { width: 50, height: 50 },
  ingredientLabel: { fontSize: 11, fontWeight: '700', color: colors.text, textAlign: 'center' },
  labelWhite:      { fontSize: 11, fontWeight: '700', color: '#fff',       textAlign: 'center' },

  infoBar: {
    backgroundColor: '#FEF9C3', borderRadius: radius.full,
    borderWidth: 1.5, borderColor: '#F59E0B',
    paddingVertical: 12, paddingHorizontal: 20,
    marginBottom: 16, alignItems: 'center',
  },
  infoBarText: { fontSize: 14, fontWeight: '800', color: '#92400E', textAlign: 'center', letterSpacing: 0.5 },

  submitBtn: { backgroundColor: colors.brandDark, borderRadius: radius.full, paddingVertical: 16, alignItems: 'center' },
  submitText: { color: colors.white, fontWeight: '800', fontSize: 16, letterSpacing: 0.5 },

  resultContainer: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  resultCard: {
    backgroundColor: colors.white, borderRadius: radius.xl, padding: spacing.xl,
    alignItems: 'center', borderWidth: 2, borderColor: colors.border,
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 5,
  },
  resultTitle: { fontSize: 26, fontWeight: '900', color: colors.brandDark, marginBottom: 8 },
  resultScore: { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 12 },
  pointsBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.brandLight, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: 16, paddingVertical: 10, marginBottom: 14,
  },
  pointsCoin:  { width: 22, height: 22 },
  pointsLabel: { fontSize: 14, fontWeight: '600', color: colors.brandDark },
  pointsValue: { fontSize: 18, fontWeight: '900', color: colors.brandDark },
  resultSub: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  resultActions: { width: '100%', gap: 12 },
  actionBtn: { borderRadius: radius.full, paddingVertical: 14, alignItems: 'center' },
  btnNext:   { backgroundColor: colors.success },
  btnRetry:  { backgroundColor: colors.brand },
  btnHome:   { backgroundColor: colors.brandDark },
  actionBtnText: { color: colors.white, fontWeight: '700', fontSize: 16 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 32 },
  achievementCard: {
    backgroundColor: colors.white, borderRadius: radius.xl, padding: spacing.xl,
    alignItems: 'center', borderWidth: 2, borderColor: '#F59E0B', width: '100%',
    shadowColor: '#F59E0B', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8,
  },
  achPopupTitle:   { fontSize: 13, fontWeight: '800', color: colors.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 },
  achPopupName:    { fontSize: 22, fontWeight: '900', color: colors.brandDark, textAlign: 'center', marginBottom: 6 },
  achPopupDesc:    { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginBottom: 20, lineHeight: 20 },
  achPopupBtn:     { backgroundColor: '#F59E0B', borderRadius: radius.full, paddingVertical: 12, paddingHorizontal: 32 },
  achPopupBtnText: { color: colors.white, fontWeight: '800', fontSize: 15 },

  bottomNav: {
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg,
  },
  navItem: { width: 56, height: 56, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center' },
  navActive: { backgroundColor: colors.brandLight },
  navGameImg: { width: 44, height: 44 },
  navAvatarWrap: { width: 32, height: 32, borderRadius: 16, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.brand },
  navAvatarImg: { width: '100%', height: '100%' },
});
