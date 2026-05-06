export const ACHIEVEMENT_ICONS = {
  // Pick the Right Ingredient
  cake_novice:       require('../../assets/images/achievements/pastry_aprentice.png'),
  choc_lover:        require('../../assets/images/achievements/rising_baker.png'),
  berry_master:      require('../../assets/images/achievements/pastry_perfectionist.png'),
  ingredient_master: require('../../assets/images/achievements/ingredients_master.png'),
  flavor_expert:     require('../../assets/images/achievements/balanced_chef.png'),
  master_baker:      require('../../assets/images/achievements/ultimate_baker.png'),

  // Spot the Difference
  eagle_eyes:        require('../../assets/images/achievements/eagle_eyes.png'),
  sharp_senses:      require('../../assets/images/achievements/sharp_eye.png'),
  difference_finder: require('../../assets/images/achievements/precision_master.png'),
  pie_eye:           require('../../assets/images/achievements/detail_oriented.png'),
  buko_spotter:      require('../../assets/images/achievements/detail_oriented.png'),
  apple_expert:      require('../../assets/images/achievements/detail_oriented.png'),

  // Sequential Baking
  order_expert:      require('../../assets/images/achievements/step-by-step_pro.png'),
  sequence_master:   require('../../assets/images/achievements/flawless_recipe.png'),
  baking_pro:        require('../../assets/images/achievements/master_baker_in_training.png'),

  // Video Lessons
  lesson_complete:   require('../../assets/images/achievements/perfect_listener.png'),
  first_batch:       require('../../assets/images/achievements/first_batch.png'),

  // Defaults
  default:           require('../../assets/images/achievements/all_rounder.png'),
};

export const getAchievementIcon = (id) => {
  if (id === null || id === undefined || id === '') return ACHIEVEMENT_ICONS.default;
  // badge_id from the server is a number — coerce so startsWith / lookup work
  const key = String(id);
  if (key.startsWith('lesson_complete')) {
    return ACHIEVEMENT_ICONS.lesson_complete;
  }
  return ACHIEVEMENT_ICONS[key] || ACHIEVEMENT_ICONS.default;
};
