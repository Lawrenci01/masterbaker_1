// @ts-nocheck
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  Modal,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CoinAnimation from '../../../components/src/CoinAnimation';
import { colors, spacing, radius } from '../../../components/src/theme';
import { BrandTitle } from '../../../components/src/ui';
import { useAuth } from '../../../components/src/context/AuthContext';
import { useFocusEffect } from 'expo-router';
import { achievementsApi } from '../../../components/src/api/progress';
import { submitOrQueueGame, queueAchievementUnlock } from '../../../components/src/utils/offlineQueue';

const getUserId = (u) => u?.id ?? u?.user_id ?? u?.student_id ?? u?.uid ?? null;
const progressKey = (uid) => `gameProgress_${uid}`;
const achKey    = (uid) => uid ? `userAchievements_${uid}` : 'userAchievements';

const TIMER_DURATION = 60; // seconds for time attack mode

const IMG = {
  coin:      require('../../../assets/images/coin.png'),
  gameCtrl:  require('../../../assets/images/game-controller.png'),
  vanilla:   require('../../../assets/images/pastrymodels/vanillastrawberry_cake.png'),
  chocolate: require('../../../assets/images/pastrymodels/chocolate_cake.png'),
  blueberry: require('../../../assets/images/pastrymodels/blueberry_cake.png'),
  pumpkin:   require('../../../assets/images/pastrymodels/pumpkin_pie.png'),
  apple:     require('../../../assets/images/pastrymodels/apple_pie.png'),
  buko:      require('../../../assets/images/pastrymodels/buko_pie.png'),
  // Ingredients (other levels)
  flour:     require('../../../assets/images/ingredients/game/blueberry_cake_hard/flour.png'),
  sugar:     require('../../../assets/images/ingredients/sugar.png'),
  butter:    require('../../../assets/images/ingredients/butter.png'),
  eggs:      require('../../../assets/images/ingredients/eggs.png'),
  milk:      require('../../../assets/images/ingredients/game/blueberry_cake_hard/milk_cream.png'),
  cocoa:     require('../../../assets/images/ingredients/game/chocolate_cake_medium/cocoa.png'),
  chocBar:   require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/chocolate.png'),
  cinnamon:  require('../../../assets/images/ingredients/game/applepie_ingredients_medium/cinnamon.png'),
  lemon:     require('../../../assets/images/ingredients/game/applepie_ingredients_medium/lemon.png'),
  cherryApple: require('../../../assets/images/ingredients/game/applepie_ingredients_medium/apple.png'),
  blueberry_ing: require('../../../assets/images/ingredients/game/blueberry_cake_hard/blueberry.png'),
  pieCrust:  require('../../../assets/images/ingredients/pie-crust.png'),
  avocado:   require('../../../assets/images/ingredients/avocado.png'),
  spices:    require('../../../assets/images/ingredients/spices.png'),
  water:     require('../../../assets/images/ingredients/filling.png'),
  // Vanilla Strawberry Cake — Easy level
  vsc_flour:           require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/flour.png'),
  vsc_sugar:           require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/sugar.png'),
  vsc_butter:          require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/butter.png'),
  vsc_egg:             require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/egg.png'),
  vsc_milk:            require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/milk_cream.png'),
  vsc_strawberry:      require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/strawberry.png'),
  vsc_whipped_cream:   require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/whipped_cream.png'),
  vsc_vanilla_extract: require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/vanilla_extract.png'),
  vsc_xcocoa:          require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/xcocoa.png'),
  vsc_xblueberry:      require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/xblueberry.png'),
  vsc_xpumpkin:        require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/xpumpkin.png'),
  vsc_xcinnamon:       require('../../../assets/images/ingredients/game/vanilla_strawberry_cake_easy/xcinnamon.png'),
  // Chocolate Cake — Medium level
  cc_flour:            require('../../../assets/images/ingredients/game/chocolate_cake_medium/flour.png'),
  cc_egg:              require('../../../assets/images/ingredients/game/chocolate_cake_medium/egg.png'),
  cc_sugar:            require('../../../assets/images/ingredients/game/chocolate_cake_medium/sugar.png'),
  cc_butter:           require('../../../assets/images/ingredients/game/chocolate_cake_medium/butter.png'),
  cc_milk:             require('../../../assets/images/ingredients/game/chocolate_cake_medium/milk_cream.png'),
  cc_cocoa:            require('../../../assets/images/ingredients/game/chocolate_cake_medium/cocoa.png'),
  cc_baking_powder:    require('../../../assets/images/ingredients/game/chocolate_cake_medium/baking_powder.png'),
  cc_strawberry:       require('../../../assets/images/ingredients/game/chocolate_cake_medium/strawberry.png'),
  cc_whipped_cream:    require('../../../assets/images/ingredients/game/chocolate_cake_medium/whipped_cream.png'),
  cc_xvanilla_extract: require('../../../assets/images/ingredients/game/chocolate_cake_medium/xvanilla_extract.png'),
  cc_xblueberry:       require('../../../assets/images/ingredients/game/chocolate_cake_medium/xblueberry.png'),
  cc_xwhite_chocolate: require('../../../assets/images/ingredients/game/chocolate_cake_medium/xwhite_chocolate.png'),
  cc_xcinnamon:        require('../../../assets/images/ingredients/game/chocolate_cake_medium/xcinnamon.png'),
  cc_xpumpkin_puree:   require('../../../assets/images/ingredients/game/chocolate_cake_medium/xpumpkin_puree.png'),
  // Blueberry Cake — Hard level
  bc_flour:            require('../../../assets/images/ingredients/game/blueberry_cake_hard/flour.png'),
  bc_egg:              require('../../../assets/images/ingredients/game/blueberry_cake_hard/egg.png'),
  bc_sugar:            require('../../../assets/images/ingredients/game/blueberry_cake_hard/sugar.png'),
  bc_butter:           require('../../../assets/images/ingredients/game/blueberry_cake_hard/butter.png'),
  bc_milk:             require('../../../assets/images/ingredients/game/blueberry_cake_hard/milk_cream.png'),
  bc_baking_powder:    require('../../../assets/images/ingredients/game/blueberry_cake_hard/baking_powder.png'),
  bc_vanilla_extract:  require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/vanilla_extract.png'),
  bc_blueberry:        require('../../../assets/images/ingredients/game/blueberry_cake_hard/blueberry.png'),
  bc_whipped_cream:    require('../../../assets/images/ingredients/game/blueberry_cake_hard/whipped_cream.png'),
  bc_food_coloring:    require('../../../assets/images/ingredients/game/blueberry_cake_hard/food_coloring.png'),
  bc_white_chocolate:  require('../../../assets/images/ingredients/game/chocolate_cake_medium/xwhite_chocolate.png'),
  bc_xcocoa:           require('../../../assets/images/ingredients/game/blueberry_cake_hard/xcocoa.png'),
  bc_xstrawberry:      require('../../../assets/images/ingredients/game/blueberry_cake_hard/xstrawberry.png'),
  bc_xpumpkin_puree:   require('../../../assets/images/ingredients/game/blueberry_cake_hard/xpumpkin_puree.png'),
  bc_xcinnamon:        require('../../../assets/images/ingredients/game/blueberry_cake_hard/xcinnamon.png'),
  bc_xnutmeg:          require('../../../assets/images/ingredients/game/blueberry_cake_hard/xnutmeg.png'),
  // Pumpkin Pie — Easy
  pp_pumpkin_puree:    require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/pumpkin_puree.png'),
  pp_egg:              require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/egg.png'),
  pp_milk:             require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/milk.png'),
  pp_cinnamon:         require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/cinnamon.png'),
  pp_sugar:            require('../../../assets/images/ingredients/game/applepie_ingredients_medium/sugar.png'),
  pp_pie_crust:        require('../../../assets/images/ingredients/game/applepie_ingredients_medium/pie_crust.png'),
  pp_xcheese:          require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/cheese.png'),
  pp_xapple:           require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/apple.png'),
  pp_xchocolate:       require('../../../assets/images/ingredients/game/pumpkinpie_ingredients_easy/chocolate.png'),
  // Apple Pie — Medium
  ap_apple:            require('../../../assets/images/ingredients/game/applepie_ingredients_medium/apple.png'),
  ap_sugar:            require('../../../assets/images/ingredients/game/applepie_ingredients_medium/sugar.png'),
  ap_cinnamon:         require('../../../assets/images/ingredients/game/applepie_ingredients_medium/cinnamon.png'),
  ap_butter:           require('../../../assets/images/ingredients/game/applepie_ingredients_medium/butter.png'),
  ap_lemon:            require('../../../assets/images/ingredients/game/applepie_ingredients_medium/lemon.png'),
  ap_cornstarch:       require('../../../assets/images/ingredients/game/applepie_ingredients_medium/cornstarch.png'),
  ap_pie_crust:        require('../../../assets/images/ingredients/game/applepie_ingredients_medium/pie_crust.png'),
  ap_xpumpkin_puree:   require('../../../assets/images/ingredients/game/applepie_ingredients_medium/pumpkin_puree.png'),
  ap_xcoconut:         require('../../../assets/images/ingredients/game/applepie_ingredients_medium/coconut.png'),
  ap_xcheese:          require('../../../assets/images/ingredients/game/applepie_ingredients_medium/cheese.png'),
  ap_xvanilla_frosting: require('../../../assets/images/ingredients/game/applepie_ingredients_medium/vanilla_frosting.png'),
  // Buko Pie — Hard
  bp_young_coconut:    require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/young_coconut.png'),
  bp_coconut_milk:     require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/coconut_milk_water.png'),
  bp_condensed_milk:   require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/condensed_milk.png'),
  bp_sugar:            require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/sugar.png'),
  bp_cornstarch:       require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/constarch.png'),
  bp_vanilla:          require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/vanilla_extract.png'),
  bp_butter:           require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/butter.png'),
  bp_pie_crust:        require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/pie_crust.png'),
  bp_egg:              require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/egg.png'),
  bp_xapple:           require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/apple.png'),
  bp_xpumpkin_puree:   require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/pumpkin_puree.png'),
  bp_xchocolate:       require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/chocolate.png'),
  bp_xstrawberries:    require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/strawberries.png'),
  bp_xcinnamon:        require('../../../assets/images/ingredients/game/bukopie_ingredients_hard/cinnamon.png'),
};

const GAME_BASE_ID = 'pick_right_ingredient';

const INGREDIENTS = [
  // Other levels
  { key: 'flour',       label: 'Flour',           img: IMG.flour },
  { key: 'sugar',       label: 'Sugar',           img: IMG.sugar },
  { key: 'butter',      label: 'Butter',          img: IMG.butter },
  { key: 'eggs',        label: 'Eggs',            img: IMG.eggs },
  { key: 'milk',        label: 'Milk/Cream',      img: IMG.milk },
  { key: 'cinnamon',    label: 'Cinnamon',        img: IMG.cinnamon },
  { key: 'pieCrust',    label: 'Pie Crust',       img: IMG.pieCrust },
  { key: 'lemon',       label: 'Lemon Juice',     img: IMG.lemon },
  { key: 'cherryApple', label: 'Apples',          img: IMG.cherryApple },
  { key: 'cocoa',       label: 'Cocoa',           img: IMG.cocoa },
  { key: 'chocBar',     label: 'Chocolate',       img: IMG.chocBar },
  { key: 'blueberry',   label: 'Blueberry',       img: IMG.blueberry_ing },
  { key: 'avocado',     label: 'Avocado',         img: IMG.avocado },
  { key: 'spices',      label: 'Spices',          img: IMG.spices },
  { key: 'water',       label: 'Water',           img: IMG.water },
  // Vanilla Strawberry Cake — Easy
  { key: 'vsc_flour',           label: 'Flour',           img: IMG.vsc_flour },
  { key: 'vsc_sugar',           label: 'Sugar',           img: IMG.vsc_sugar },
  { key: 'vsc_butter',          label: 'Butter',          img: IMG.vsc_butter },
  { key: 'vsc_egg',             label: 'Eggs',            img: IMG.vsc_egg },
  { key: 'vsc_milk',            label: 'Milk/Cream',      img: IMG.vsc_milk },
  { key: 'vsc_strawberry',      label: 'Strawberries',    img: IMG.vsc_strawberry },
  { key: 'vsc_whipped_cream',   label: 'Whipped Cream',   img: IMG.vsc_whipped_cream },
  { key: 'vsc_vanilla_extract', label: 'Vanilla Extract', img: IMG.vsc_vanilla_extract },
  { key: 'vsc_xcocoa',          label: 'Cocoa',           img: IMG.vsc_xcocoa },
  { key: 'vsc_xblueberry',      label: 'Blueberry',       img: IMG.vsc_xblueberry },
  { key: 'vsc_xpumpkin',        label: 'Pumpkin',         img: IMG.vsc_xpumpkin },
  { key: 'vsc_xcinnamon',       label: 'Cinnamon',        img: IMG.vsc_xcinnamon },
  // Chocolate Cake — Medium
  { key: 'cc_flour',            label: 'Flour',           img: IMG.cc_flour },
  { key: 'cc_egg',              label: 'Eggs',            img: IMG.cc_egg },
  { key: 'cc_sugar',            label: 'Sugar',           img: IMG.cc_sugar },
  { key: 'cc_butter',           label: 'Butter',          img: IMG.cc_butter },
  { key: 'cc_milk',             label: 'Milk/Cream',      img: IMG.cc_milk },
  { key: 'cc_cocoa',            label: 'Cocoa',           img: IMG.cc_cocoa },
  { key: 'cc_baking_powder',    label: 'Baking Powder',   img: IMG.cc_baking_powder },
  { key: 'cc_strawberry',       label: 'Strawberries',    img: IMG.cc_strawberry },
  { key: 'cc_whipped_cream',    label: 'Whipped Cream',   img: IMG.cc_whipped_cream },
  { key: 'cc_xvanilla_extract', label: 'Vanilla Extract', img: IMG.cc_xvanilla_extract },
  { key: 'cc_xblueberry',       label: 'Blueberry',       img: IMG.cc_xblueberry },
  { key: 'cc_xwhite_chocolate', label: 'White Chocolate', img: IMG.cc_xwhite_chocolate },
  { key: 'cc_xcinnamon',        label: 'Cinnamon',        img: IMG.cc_xcinnamon },
  { key: 'cc_xpumpkin_puree',   label: 'Pumpkin Puree',   img: IMG.cc_xpumpkin_puree },
  // Blueberry Cake — Hard
  { key: 'bc_flour',            label: 'Flour',           img: IMG.bc_flour },
  { key: 'bc_egg',              label: 'Eggs',            img: IMG.bc_egg },
  { key: 'bc_sugar',            label: 'Sugar',           img: IMG.bc_sugar },
  { key: 'bc_butter',           label: 'Butter',          img: IMG.bc_butter },
  { key: 'bc_milk',             label: 'Milk/Cream',      img: IMG.bc_milk },
  { key: 'bc_baking_powder',    label: 'Baking Powder',   img: IMG.bc_baking_powder },
  { key: 'bc_vanilla_extract',  label: 'Vanilla Extract', img: IMG.bc_vanilla_extract },
  { key: 'bc_blueberry',        label: 'Blueberry',       img: IMG.bc_blueberry },
  { key: 'bc_whipped_cream',    label: 'Whipped Cream',   img: IMG.bc_whipped_cream },
  { key: 'bc_food_coloring',    label: 'Food Coloring',   img: IMG.bc_food_coloring },
  { key: 'bc_white_chocolate',  label: 'White Chocolate', img: IMG.bc_white_chocolate },
  { key: 'bc_xcocoa',           label: 'Cocoa',           img: IMG.bc_xcocoa },
  { key: 'bc_xstrawberry',      label: 'Strawberries',    img: IMG.bc_xstrawberry },
  { key: 'bc_xpumpkin_puree',   label: 'Pumpkin Puree',   img: IMG.bc_xpumpkin_puree },
  { key: 'bc_xcinnamon',        label: 'Cinnamon',        img: IMG.bc_xcinnamon },
  { key: 'bc_xnutmeg',          label: 'Nutmeg',          img: IMG.bc_xnutmeg },
  // Pumpkin Pie — Easy
  { key: 'pp_pumpkin_puree',    label: 'Pumpkin Puree',   img: IMG.pp_pumpkin_puree },
  { key: 'pp_egg',              label: 'Eggs',            img: IMG.pp_egg },
  { key: 'pp_milk',             label: 'Milk/Cream',      img: IMG.pp_milk },
  { key: 'pp_cinnamon',         label: 'Cinnamon',        img: IMG.pp_cinnamon },
  { key: 'pp_sugar',            label: 'Sugar',           img: IMG.pp_sugar },
  { key: 'pp_pie_crust',        label: 'Pie Crust',       img: IMG.pp_pie_crust },
  { key: 'pp_xcheese',          label: 'Cheese',          img: IMG.pp_xcheese },
  { key: 'pp_xapple',           label: 'Apples',          img: IMG.pp_xapple },
  { key: 'pp_xchocolate',       label: 'Chocolate',       img: IMG.pp_xchocolate },
  // Apple Pie — Medium
  { key: 'ap_apple',            label: 'Apples',          img: IMG.ap_apple },
  { key: 'ap_sugar',            label: 'Sugar',           img: IMG.ap_sugar },
  { key: 'ap_cinnamon',         label: 'Cinnamon',        img: IMG.ap_cinnamon },
  { key: 'ap_butter',           label: 'Butter',          img: IMG.ap_butter },
  { key: 'ap_lemon',            label: 'Lemon Juice',     img: IMG.ap_lemon },
  { key: 'ap_cornstarch',       label: 'Cornstarch',      img: IMG.ap_cornstarch },
  { key: 'ap_pie_crust',        label: 'Pie Crust',       img: IMG.ap_pie_crust },
  { key: 'ap_xpumpkin_puree',   label: 'Pumpkin Puree',   img: IMG.ap_xpumpkin_puree },
  { key: 'ap_xcoconut',         label: 'Coconut',         img: IMG.ap_xcoconut },
  { key: 'ap_xcheese',          label: 'Cheese',          img: IMG.ap_xcheese },
  { key: 'ap_xvanilla_frosting',label: 'Vanilla Frosting',img: IMG.ap_xvanilla_frosting },
  // Buko Pie — Hard
  { key: 'bp_young_coconut',    label: 'Young Coconut',   img: IMG.bp_young_coconut },
  { key: 'bp_coconut_milk',     label: 'Coconut Milk',    img: IMG.bp_coconut_milk },
  { key: 'bp_condensed_milk',   label: 'Condensed Milk',  img: IMG.bp_condensed_milk },
  { key: 'bp_sugar',            label: 'Sugar',           img: IMG.bp_sugar },
  { key: 'bp_cornstarch',       label: 'Cornstarch',      img: IMG.bp_cornstarch },
  { key: 'bp_vanilla',          label: 'Vanilla',         img: IMG.bp_vanilla },
  { key: 'bp_butter',           label: 'Butter',          img: IMG.bp_butter },
  { key: 'bp_pie_crust',        label: 'Pie Crust',       img: IMG.bp_pie_crust },
  { key: 'bp_egg',              label: 'Eggs',            img: IMG.bp_egg },
  { key: 'bp_xapple',           label: 'Apples',          img: IMG.bp_xapple },
  { key: 'bp_xpumpkin_puree',   label: 'Pumpkin Puree',   img: IMG.bp_xpumpkin_puree },
  { key: 'bp_xchocolate',       label: 'Chocolate',       img: IMG.bp_xchocolate },
  { key: 'bp_xstrawberries',    label: 'Strawberries',    img: IMG.bp_xstrawberries },
  { key: 'bp_xcinnamon',        label: 'Cinnamon',        img: IMG.bp_xcinnamon },
];

// ─── CAKE LEVELS ──────────────────────────────────────────────────────────────
const CAKE_LEVELS = [
  { id: 'strawberry', label: 'VANILLA STRAWBERRY CAKE', difficulty: 'Easy',   diffColor: '#FF6B9D', thumb: IMG.vanilla },
  { id: 'chocolate',  label: 'CHOCOLATE CAKE',          difficulty: 'Medium', diffColor: '#8B4513', thumb: IMG.chocolate },
  { id: 'blueberry',  label: 'BLUEBERRY CAKE',          difficulty: 'Hard',   diffColor: '#4169E1', thumb: IMG.blueberry },
];

const CAKE_LEVEL_DATA = {
  strawberry: {
    id: 'strawberry',
    title: 'VANILLA STRAWBERRY CAKE',
    thumb: IMG.vanilla,
    correct: ['vsc_flour', 'vsc_sugar', 'vsc_butter', 'vsc_egg', 'vsc_milk', 'vsc_strawberry', 'vsc_whipped_cream', 'vsc_vanilla_extract'],
    pool:    ['vsc_flour', 'vsc_sugar', 'vsc_butter', 'vsc_egg', 'vsc_milk', 'vsc_strawberry', 'vsc_whipped_cream', 'vsc_vanilla_extract', 'vsc_xcocoa', 'vsc_xblueberry', 'vsc_xpumpkin', 'vsc_xcinnamon'],
    next: 'chocolate',
    achievement: { id: 'ingredient_master', title: 'Ingredient Master', desc: 'Perfect score on Vanilla Strawberry Cake' },
  },
  chocolate: {
    id: 'chocolate',
    title: 'CHOCOLATE CAKE',
    thumb: IMG.chocolate,
    correct: ['cc_flour', 'cc_egg', 'cc_sugar', 'cc_butter', 'cc_milk', 'cc_cocoa', 'cc_baking_powder', 'cc_strawberry', 'cc_whipped_cream'],
    pool: ['cc_flour', 'cc_egg', 'cc_sugar', 'cc_butter', 'cc_milk', 'cc_cocoa', 'cc_baking_powder', 'cc_strawberry', 'cc_whipped_cream', 'cc_xvanilla_extract', 'cc_xblueberry', 'cc_xwhite_chocolate', 'cc_xcinnamon', 'cc_xpumpkin_puree'],
    next: 'blueberry',
    achievement: { id: 'flavor_expert', title: 'Flavor Expert', desc: 'Perfect score on Chocolate Cake' },
  },
  blueberry: {
    id: 'blueberry',
    title: 'BLUEBERRY CAKE',
    thumb: IMG.blueberry,
    correct: ['bc_flour', 'bc_egg', 'bc_sugar', 'bc_butter', 'bc_milk', 'bc_baking_powder', 'bc_vanilla_extract', 'bc_blueberry', 'bc_whipped_cream', 'bc_food_coloring', 'bc_white_chocolate'],
    pool: ['bc_flour', 'bc_egg', 'bc_sugar', 'bc_butter', 'bc_milk', 'bc_baking_powder', 'bc_vanilla_extract', 'bc_blueberry', 'bc_whipped_cream', 'bc_food_coloring', 'bc_white_chocolate', 'bc_xcocoa', 'bc_xstrawberry', 'bc_xpumpkin_puree', 'bc_xcinnamon', 'bc_xnutmeg'],
    next: null,
    achievement: { id: 'master_baker', title: 'Master Baker', desc: 'Perfect score on Blueberry Cake' },
  },
};

// ─── PIE LEVELS ───────────────────────────────────────────────────────────────
const PIE_LEVELS = [
  { id: 'strawberry', label: 'PUMPKIN PIE', difficulty: 'Easy',   diffColor: '#4CAF82', thumb: IMG.pumpkin },
  { id: 'chocolate',  label: 'APPLE PIE',   difficulty: 'Medium', diffColor: '#F59E0B', thumb: IMG.apple },
  { id: 'blueberry',  label: 'BUKO PIE',    difficulty: 'Hard',   diffColor: '#E05252', thumb: IMG.buko },
];

const PIE_LEVEL_DATA = {
  strawberry: {
    id: 'strawberry',
    title: 'PUMPKIN PIE',
    thumb: IMG.pumpkin,
    correct: ['pp_pumpkin_puree', 'pp_egg', 'pp_milk', 'pp_sugar', 'pp_cinnamon', 'pp_pie_crust'],
    pool:    ['pp_pumpkin_puree', 'pp_egg', 'pp_milk', 'pp_sugar', 'pp_cinnamon', 'pp_pie_crust', 'pp_xcheese', 'pp_xapple', 'pp_xchocolate'],
    next: 'chocolate',
    achievement: { id: 'ingredient_master', title: 'Ingredient Master', desc: 'Perfect score on Pumpkin Pie' },
  },
  chocolate: {
    id: 'chocolate',
    title: 'APPLE PIE',
    thumb: IMG.apple,
    correct: ['ap_apple', 'ap_sugar', 'ap_cinnamon', 'ap_butter', 'ap_lemon', 'ap_cornstarch', 'ap_pie_crust'],
    pool:    ['ap_apple', 'ap_sugar', 'ap_cinnamon', 'ap_butter', 'ap_lemon', 'ap_cornstarch', 'ap_pie_crust', 'ap_xpumpkin_puree', 'ap_xcoconut', 'ap_xcheese', 'ap_xvanilla_frosting'],
    next: 'blueberry',
    achievement: { id: 'flavor_expert', title: 'Flavor Expert', desc: 'Perfect score on Apple Pie' },
  },
  blueberry: {
    id: 'blueberry',
    title: 'BUKO PIE',
    thumb: IMG.buko,
    correct: ['bp_young_coconut', 'bp_coconut_milk', 'bp_condensed_milk', 'bp_sugar', 'bp_cornstarch', 'bp_vanilla', 'bp_butter', 'bp_pie_crust', 'bp_egg'],
    pool:    ['bp_young_coconut', 'bp_coconut_milk', 'bp_condensed_milk', 'bp_sugar', 'bp_cornstarch', 'bp_vanilla', 'bp_butter', 'bp_pie_crust', 'bp_egg', 'bp_xapple', 'bp_xpumpkin_puree', 'bp_xchocolate', 'bp_xstrawberries', 'bp_xcinnamon'],
    next: null,
    achievement: { id: 'master_baker', title: 'Master Baker', desc: 'Perfect score on Buko Pie' },
  },
};

// ── Level Select ──────────────────────────────────────────────────────────────
function LevelSelect({ onSelectLevel, onTimeAttack, unlockedLevels, levels, title }) {
  return (
    <ScrollView contentContainerStyle={styles.levelContainer} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.levelsLabel}>LEVELS</Text>
      {levels.map((l) => {
        const isUnlocked = l.id === 'strawberry' || unlockedLevels.includes(l.id);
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
function GameResult({ score, total, isPerfect, levelData, pointsEarned, timedOut, onNext, onRetry, onHome }) {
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
              {levelData.next && (
                <TouchableOpacity style={[styles.actionBtn, styles.btnNext]} onPress={() => onNext(levelData.next)}>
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
function GamePlay({ levelId, onBack, onComplete, isTimeAttack, levelData: allLevelData }) {
  const data = allLevelData[levelId];
  const [shuffledPool, setShuffledPool] = useState([]);
  const [selected,  setSelected]  = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const [timeLeft,  setTimeLeft]  = useState(isTimeAttack ? TIMER_DURATION : null);
  const gameFinishedRef = useRef(false);

  useEffect(() => {
    // Shuffle the ingredient pool on level load
    const pool = data.pool || INGREDIENTS.map(i => i.key);
    setShuffledPool([...pool].sort(() => Math.random() - 0.5));
  }, [levelId]);

  useEffect(() => {
    if (!isTimeAttack) return;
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
  }, []);

  const toggle = (key) => {
    if (submitted || gameFinishedRef.current) return;
    setSelected((s) => (s.includes(key) ? s.filter((x) => x !== key) : [...s, key]));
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
    const sel     = selected.includes(key);
    const correct = data.correct.includes(key);
    if (submitted) {
      if (sel && correct)   return [styles.ingredientCard, styles.cardCorrect];
      if (sel && !correct)  return [styles.ingredientCard, styles.cardWrong];
      if (!sel && correct)  return [styles.ingredientCard, styles.cardMissed];
      return styles.ingredientCard;
    }
    return sel ? [styles.ingredientCard, styles.cardSelected] : styles.ingredientCard;
  };

  const getLabelStyle = (key) => {
    const sel     = selected.includes(key);
    const correct = data.correct.includes(key);
    if (submitted) {
      if (sel && correct)  return styles.labelWhite;
      if (sel && !correct) return styles.labelWhite;
      return styles.ingredientLabel;
    }
    return sel ? styles.labelWhite : styles.ingredientLabel;
  };

  const timerColor = isTimeAttack && timeLeft <= 10 ? colors.error : colors.brandDark;

  return (
    <ScrollView contentContainerStyle={styles.gameContent} showsVerticalScrollIndicator={false}>
      {/* Timer bar */}
      {isTimeAttack && (
        <View style={styles.timerBar}>
          <Ionicons name="timer" size={16} color={timerColor} />
          <Text style={[styles.timerText, { color: timerColor }]}>{timeLeft}s</Text>
          <View style={styles.timerTrack}>
            <View
              style={[
                styles.timerFill,
                {
                  width: `${(timeLeft / TIMER_DURATION) * 100}%`,
                  backgroundColor: timerColor,
                },
              ]}
            />
          </View>
        </View>
      )}

      <Text style={styles.gameTitle}>Pick the Right Ingredient</Text>

      {/* Recipe card */}
      <View style={styles.recipeCard}>
        <Image source={data.thumb} style={styles.recipeImage} resizeMode="contain" />
        <View style={styles.recipeLabelBox}>
          <Text style={styles.recipeTitle}>{data.title}</Text>
        </View>
      </View>

      <Text style={styles.instruction}>
        Tap all the correct ingredients for this pastry:
      </Text>

      {/* Ingredient grid — 3 columns */}
      <View style={styles.ingredientGrid}>
        {shuffledPool.map((key) => {
          const item = INGREDIENTS.find(i => i.key === key);
          if (!item) return null;
          return (
            <TouchableOpacity
              key={item.key}
              style={getCardStyle(item.key)}
              onPress={() => toggle(item.key)}
              activeOpacity={0.8}
            >
              <Image source={item.img} style={styles.ingredientImg} resizeMode="contain" />
              <Text style={getLabelStyle(item.key)}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Info bar */}
      <View style={styles.infoBar}>
        <Text style={styles.infoBarText}>
          {isTimeAttack
            ? '✅ Correct = 150 pts each   |   ❌ Wrong = 0 pts'
            : '✅ Correct = 100 pts each   |   ❌ Wrong = 0 pts'}
        </Text>
      </View>

      {/* Submit */}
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
function BottomNav({ router, activeTab, onBeforeNav }) {
  const { profileImage } = useAuth();
  const navTo = (tab, route) => {
    if (activeTab === tab) return;
    const go = () => router.replace(route);
    if (onBeforeNav) { onBeforeNav(go); } else { go(); }
  };
  return (
    <View style={styles.bottomNav}>
      <TouchableOpacity
        style={[styles.navItem, activeTab === 'games' && styles.navActive]}
        onPress={() => navTo('games', '/dashboard/game-activities')}
      >
        <Image source={IMG.gameCtrl} style={styles.navGameImg} resizeMode="contain" />
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.navItem, activeTab === 'leaderboard' && styles.navActive]}
        onPress={() => navTo('leaderboard', '/dashboard/leaderboard')}
      >
        <MaterialCommunityIcons name="podium" size={28} color={colors.brandDark} />
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.navItem, activeTab === 'profile' && styles.navActive]}
        onPress={() => navTo('profile', '/dashboard/profile')}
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
  const params = useLocalSearchParams();
  const pathFromParams = params?.path;

  // Force log to understand what's happening
  console.log('🚀 PICK_RIGHT_INGREDIENT LOADED');
  console.log('📍 ALL PARAMS:', JSON.stringify(params));
  console.log('📍 PATH PARAM:', pathFromParams);
  console.log('📍 PATH TYPE:', typeof pathFromParams);
  console.log('📍 IS PIE?:', pathFromParams === 'pie');

  const { user, coins, addCoins, gameProgress, unlockLevel, setGameProgress } = useAuth();

  const [selectedLevel,   setSelectedLevel]   = useState(null);
  const [result,          setSelectedResult]  = useState(null);
  const [achievementPopup,setAchievementPopup]= useState(null);
  const [coinAnimKey,     setCoinAnimKey]     = useState(0);
  const [showCoinAnim,    setShowCoinAnim]    = useState(false);
  const [isTimeAttack,    setIsTimeAttack]    = useState(params?.timeAttack === 'true');
  const [retryCount,      setRetryCount]      = useState(0);

  // Select levels based on path parameter
  let levelsToUse;
  let levelDataToUse;

  if (pathFromParams === 'pie') {
    console.log('✅ USING PIE LEVELS');
    levelsToUse = PIE_LEVELS;
    levelDataToUse = PIE_LEVEL_DATA;
  } else {
    console.log('✅ USING CAKE LEVELS');
    levelsToUse = CAKE_LEVELS;
    levelDataToUse = CAKE_LEVEL_DATA;
  }

  const gameId   = `pick_right_ingredient_${pathFromParams || 'cake'}`;
  const [unlocked, setUnlocked] = useState(gameProgress[gameId] || []);

  useFocusEffect(
    useCallback(() => {
      const uid = getUserId(user);
      if (uid) {
        AsyncStorage.getItem(progressKey(uid)).then((stored) => {
          if (stored) {
            const parsed = JSON.parse(stored);
            const list = parsed[gameId] || [];
            setUnlocked(list);
            if (JSON.stringify(parsed) !== JSON.stringify(gameProgress)) {
              setGameProgress(parsed);
            }
          }
        });
      }
    }, [user, gameProgress, gameId])
  );

  useEffect(() => {
    setUnlocked(gameProgress[gameId] || []);
  }, [gameProgress, gameId]);

  const confirmExit = (onConfirm) => {    const isActive = selectedLevel !== null && result === null;
    if (isActive) {
      Alert.alert(
        'Exit Game?',
        'Your current progress will be lost.',
        [
          { text: 'Keep Playing', style: 'cancel' },
          { text: 'Exit', style: 'destructive', onPress: onConfirm },
        ]
      );
    } else {
      onConfirm();
    }
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (result) { router.replace('/dashboard/game-activities'); return true; }
      if (selectedLevel) {
        Alert.alert(
          'Exit Game?',
          'Your current progress will be lost.',
          [
            { text: 'Keep Playing', style: 'cancel' },
            { text: 'Exit', style: 'destructive', onPress: () => setSelectedLevel(null) },
          ]
        );
        return true;
      }
      if (router.canGoBack()) { router.back(); } else { router.replace('/dashboard/game-activities'); }
      return true;
    });
    return () => sub.remove();
  }, [result, selectedLevel, router]);

  const handleComplete = (score, total, isPerfect, levelData, timedOut = false) => {
    const basePoints  = isTimeAttack
      ? (timedOut ? 0 : score * 150)
      : score * 100;
    const pointsEarned = Math.floor(basePoints * (retryCount > 0 ? 0.5 : 1));
    addCoins(pointsEarned);

    if (isPerfect) {
      if (levelData.next) {
        unlockLevel(gameId, levelData.next);
      } else if (levelData.id === 'blueberry') {
        // Mark this game as complete to unlock Sequential Baking
        const pathSuffix = pathFromParams === 'pie' ? '_pie' : '_cake';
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
        const achId = ach.id || `achievement_pick_right_ingredient_${levelData.id}`;
        achievementsApi.unlock(achId, uid, ach?.title, ach?.desc).catch((err) => {
          const isNetwork =
            err instanceof TypeError ||
            err?.message === 'Network request failed' ||
            err?.message === 'Failed to fetch';
          if (isNetwork) {
            queueAchievementUnlock(uid, achId, ach?.title, ach?.desc);
          }
        });
        setAchievementPopup(ach);
      }
    }

    submitOrQueueGame(getUserId(user), {
      game_type:      'pick_right_ingredient',
      path:           pathFromParams || 'cake',
      level:          levelData.id,
      score,
      total,
      is_perfect:     isPerfect,
      points_earned:  pointsEarned,
      is_time_attack: isTimeAttack,
    });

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
            <Ionicons name="trophy" size={48} color="#F59E0B" style={{ marginBottom: 12 }} />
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
            result
              ? router.replace('/dashboard/game-activities')
              : selectedLevel
              ? confirmExit(() => setSelectedLevel(null))
              : (router.canGoBack() ? router.back() : router.replace('/dashboard/game-activities'))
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
            onNext={(id) => {
              setSelectedResult(null);
              setSelectedLevel(id);
              setRetryCount(0);
            }}
            onRetry={() => {
              setRetryCount((r) => r + 1);
              setSelectedResult(null);
            }}
            onHome={() => router.replace('/dashboard')}
          />
        ) : selectedLevel ? (
          <GamePlay
            levelId={selectedLevel}
            onBack={() => setSelectedLevel(null)}
            onComplete={handleComplete}
            isTimeAttack={isTimeAttack}
            levelData={levelDataToUse}
          />
        ) : (
          <LevelSelect
            onSelectLevel={(id) => { setSelectedLevel(id); setRetryCount(0); }}
            onTimeAttack={() => { setIsTimeAttack(true); setSelectedLevel('strawberry'); setRetryCount(0); }}
            unlockedLevels={unlocked}
            levels={levelsToUse}
            title="Pick the Right Ingredient"
          />
        )}
      </View>

      {(!selectedLevel && !result) && <BottomNav router={router} activeTab="games" />}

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

  // Level Select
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
  penaltyNote: {
    fontSize: 12, color: colors.textMuted, fontStyle: 'italic', textAlign: 'center', marginTop: 12,
  },

  // Gameplay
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

  gameTitle: {
    fontSize: 20, fontWeight: '800', color: colors.brandDark,
    textAlign: 'center', marginBottom: 16,
  },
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

  instruction: {
    fontSize: 13, color: colors.textMuted, fontStyle: 'italic',
    textAlign: 'center', marginBottom: 14,
  },

  // 3-column grid
  ingredientGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14,
    justifyContent: 'flex-start',
  },
  ingredientCard: {
    width: '31%',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 4,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 4,
  },
  cardSelected: { backgroundColor: colors.brandDark, borderColor: colors.brandDark },
  cardCorrect:  { backgroundColor: colors.success,   borderColor: colors.success },
  cardWrong:    { backgroundColor: colors.error,     borderColor: colors.error },
  cardMissed:   { backgroundColor: '#F59E0B',        borderColor: '#F59E0B' },
  ingredientImg: { width: 50, height: 50 },
  ingredientLabel: {
    fontSize: 11, fontWeight: '700', color: colors.text, textAlign: 'center',
  },
  labelWhite:   { fontSize: 11, fontWeight: '700', color: '#fff', textAlign: 'center' },

  infoBarPill: {
    backgroundColor: '#FEF9C3',
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBarText: { 
    fontSize: 14, 
    fontWeight: '800', 
    color: '#92400E', 
    textAlign: 'center',
    letterSpacing: 0.5,
  },

  submitBtn: {
    backgroundColor: colors.brandDark, borderRadius: radius.full,
    paddingVertical: 16, alignItems: 'center',
  },
  submitText: { color: colors.white, fontWeight: '800', fontSize: 16, letterSpacing: 0.5 },

  // Result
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
  btnNext:  { backgroundColor: colors.success },
  btnRetry: { backgroundColor: colors.brand },
  btnHome:  { backgroundColor: colors.brandDark },
  actionBtnText: { color: colors.white, fontWeight: '700', fontSize: 16 },

  // Achievement Modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 32,
  },
  achievementCard: {
    backgroundColor: colors.white, borderRadius: radius.xl, padding: spacing.xl,
    alignItems: 'center', borderWidth: 2, borderColor: '#F59E0B', width: '100%',
    shadowColor: '#F59E0B', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8,
  },
  achPopupTitle: { fontSize: 13, fontWeight: '800', color: colors.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 },
  achPopupName:  { fontSize: 22, fontWeight: '900', color: colors.brandDark, textAlign: 'center', marginBottom: 6 },
  achPopupDesc:  { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginBottom: 20, lineHeight: 20 },
  achPopupBtn:   { backgroundColor: '#F59E0B', borderRadius: radius.full, paddingVertical: 12, paddingHorizontal: 32 },
  achPopupBtnText: { color: colors.white, fontWeight: '800', fontSize: 15 },

  // Bottom Nav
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
