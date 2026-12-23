/** Bodyweight exercise library. Every entry maps to a figure clip. */

export const EXERCISES = [
  { id: "arm-circles", name: "Arm Circles", phase: "warmup", group: "mobility", muscles: ["shoulders"], quiet: true, level: 1, anim: "arm-circles", period: 1600, cue: "Sweep big circles and keep the ribs quiet.", breath: "Breathe easily through the circles." },
  { id: "shoulder-rolls", name: "Shoulder Rolls", phase: "warmup", group: "mobility", muscles: ["shoulders"], quiet: true, level: 1, anim: "shoulder-rolls", period: 1800, cue: "Roll the shoulders up, back, and down.", breath: "Exhale as the shoulders drop." },
  { id: "torso-twists", name: "Standing Torso Twists", phase: "warmup", group: "core", muscles: ["core"], quiet: true, level: 1, anim: "torso-twist", period: 1600, cue: "Rotate from the ribs and keep the hips mostly still.", breath: "Exhale as you twist." },
  { id: "hip-circles", name: "Hip Circles", phase: "warmup", group: "mobility", muscles: ["glutes"], quiet: true, level: 1, anim: "hip-circles", period: 2000, cue: "Hands on hips, draw slow circles with the pelvis.", breath: "Keep the breath smooth." },
  { id: "leg-swings", name: "Leg Swings", phase: "warmup", group: "lower", muscles: ["hamstrings", "glutes"], quiet: true, level: 1, anim: "leg-swings", period: 1400, cue: "Swing one leg forward and back with a tall stance.", breath: "Exhale on the forward swing." },
  { id: "inchworm", name: "Inchworm", phase: "warmup", group: "full", muscles: ["core", "hamstrings"], quiet: true, level: 2, anim: "inchworm", period: 3200, cue: "Walk the hands out to a plank, then walk the feet in.", breath: "Exhale as you fold." },
  { id: "cat-cow", name: "Cat-Cow", phase: "warmup", group: "mobility", muscles: ["core", "back"], quiet: true, level: 1, anim: "cat-cow", period: 2400, cue: "Round the spine, then lift the chest and tail.", breath: "Inhale cow, exhale cat." },
  { id: "march", name: "March in Place", phase: "warmup", group: "cardio", muscles: ["cardio"], quiet: true, level: 1, anim: "march", period: 900, cue: "Drive the knees up and swing the opposite arm.", breath: "Keep a steady rhythm." },
  { id: "jumping-jacks", name: "Jumping Jacks", phase: "warmup", group: "cardio", muscles: ["cardio"], quiet: false, level: 1, anim: "jumping-jack", period: 900, quietAlt: "step-jacks", cue: "Jump the feet wide as the arms reach overhead.", breath: "Stay light on the feet." },
  { id: "step-jacks", name: "Step Jacks", phase: "warmup", group: "cardio", muscles: ["cardio"], quiet: true, level: 1, anim: "step-jack", period: 1100, cue: "Step one foot out as the arms rise, then switch.", breath: "Stay quiet and controlled." },
  { id: "worlds-greatest", name: "World's Greatest Stretch", phase: "warmup", group: "mobility", muscles: ["glutes", "hamstrings"], quiet: true, level: 2, anim: "worlds-greatest", period: 2800, cue: "Lunge, plant the inside hand, and rotate the top arm open.", breath: "Inhale to lengthen, exhale to rotate." },
  { id: "high-knees-warm", name: "High Knees", phase: "warmup", group: "cardio", muscles: ["cardio"], quiet: false, level: 2, anim: "high-knees", period: 700, quietAlt: "march", cue: "Run in place and lift the knees to hip height.", breath: "Quick nasal breaths." },

  { id: "wall-push-up", name: "Wall Push-Up", phase: "main", group: "push", muscles: ["chest", "triceps"], quiet: true, level: 1, anim: "wall-push-up", period: 1800, cue: "Hands on the wall, body straight, chest toward the wall.", breath: "Inhale in, exhale as you press." },
  { id: "knee-push-up", name: "Knee Push-Up", phase: "main", group: "push", muscles: ["chest", "triceps"], quiet: true, level: 1, anim: "knee-push-up", period: 1800, cue: "Knees down, body long, lower the chest between the hands.", breath: "Inhale down, exhale up." },
  { id: "push-up", name: "Push-Up", phase: "main", group: "push", muscles: ["chest", "triceps", "core"], quiet: true, level: 2, anim: "push-up", period: 1800, cue: "Hands under shoulders, lower as one piece, press the floor away.", breath: "Inhale down, exhale up." },
  { id: "wide-push-up", name: "Wide Push-Up", phase: "main", group: "push", muscles: ["chest"], quiet: true, level: 2, anim: "push-up", period: 1900, cue: "Hands wider than shoulders, elbows about 45 degrees.", breath: "Inhale down, exhale up." },
  { id: "diamond-push-up", name: "Diamond Push-Up", phase: "main", group: "push", muscles: ["triceps", "chest"], quiet: true, level: 3, anim: "push-up", period: 2000, cue: "Hands close, elbows track back, keep the hips level.", breath: "Inhale down, exhale up." },
  { id: "pike-push-up", name: "Pike Push-Up", phase: "main", group: "push", muscles: ["shoulders", "triceps"], quiet: true, level: 3, anim: "pike-push-up", period: 2000, cue: "Hips high, lower the crown toward the floor, press up.", breath: "Inhale down, exhale up." },
  { id: "shoulder-tap", name: "Shoulder Taps", phase: "main", group: "push", muscles: ["core", "shoulders"], quiet: true, level: 2, anim: "shoulder-tap", period: 1400, cue: "High plank, tap the opposite shoulder without rocking the hips.", breath: "Exhale on each tap." },

  { id: "superman", name: "Superman", phase: "main", group: "pull", muscles: ["back", "glutes"], quiet: true, level: 1, anim: "superman", period: 2000, cue: "Lie prone and lift the arms, chest, and legs together.", breath: "Exhale as you lift." },
  { id: "superman-hold", name: "Superman Hold", phase: "main", group: "pull", muscles: ["back", "glutes"], quiet: true, level: 2, anim: "superman", period: 2600, cue: "Hold the lifted position and keep the neck long.", breath: "Small steady breaths." },
  { id: "snow-angel", name: "Reverse Snow Angels", phase: "main", group: "pull", muscles: ["back", "shoulders"], quiet: true, level: 2, anim: "snow-angel", period: 2200, cue: "Prone, sweep the arms from hips to overhead without shrugging.", breath: "Exhale as the arms travel." },
  { id: "prone-y", name: "Prone Y Raise", phase: "main", group: "pull", muscles: ["back", "shoulders"], quiet: true, level: 2, anim: "snow-angel", period: 2000, cue: "Thumbs up, lift the arms into a Y and squeeze the mid-back.", breath: "Exhale on the lift." },
  { id: "swimmer", name: "Prone Swimmers", phase: "main", group: "pull", muscles: ["back"], quiet: true, level: 3, anim: "superman", period: 1600, cue: "Hover the limbs and flutter opposite arm and leg.", breath: "Keep the breath moving." },

  { id: "squat", name: "Bodyweight Squat", phase: "main", group: "lower", muscles: ["quads", "glutes"], quiet: true, level: 1, anim: "squat", period: 1800, cue: "Sit the hips back, knees track over toes, chest proud.", breath: "Inhale down, exhale up." },
  { id: "sumo-squat", name: "Sumo Squat", phase: "main", group: "lower", muscles: ["glutes", "quads"], quiet: true, level: 1, anim: "squat", period: 1900, cue: "Wide stance, toes out, sit straight down.", breath: "Inhale down, exhale up." },
  { id: "reverse-lunge", name: "Reverse Lunge", phase: "main", group: "lower", muscles: ["quads", "glutes"], quiet: true, level: 2, anim: "lunge", period: 2000, cue: "Step back, drop the back knee, drive through the front heel.", breath: "Inhale down, exhale up." },
  { id: "forward-lunge", name: "Forward Lunge", phase: "main", group: "lower", muscles: ["quads", "glutes"], quiet: true, level: 2, anim: "lunge", period: 2000, cue: "Step forward, both knees near 90 degrees, push back to stand.", breath: "Inhale down, exhale up." },
  { id: "side-lunge", name: "Side Lunge", phase: "main", group: "lower", muscles: ["glutes", "quads"], quiet: true, level: 2, anim: "side-lunge", period: 2000, cue: "Sit into one hip and keep the other leg long.", breath: "Inhale as you sit." },
  { id: "glute-bridge", name: "Glute Bridge", phase: "main", group: "lower", muscles: ["glutes", "hamstrings"], quiet: true, level: 1, anim: "glute-bridge", period: 1800, cue: "Feet planted, drive the hips up and squeeze at the top.", breath: "Exhale as the hips rise." },
  { id: "calf-raise", name: "Calf Raise", phase: "main", group: "lower", muscles: ["calves"], quiet: true, level: 1, anim: "calf-raise", period: 1400, cue: "Rise onto the balls of the feet and lower with control.", breath: "Exhale on the rise." },
  { id: "wall-sit", name: "Wall Sit", phase: "main", group: "lower", muscles: ["quads"], quiet: true, level: 2, anim: "wall-sit", period: 2400, cue: "Back on the wall, thighs near parallel, knees over ankles.", breath: "Slow steady breaths." },
  { id: "squat-pulse", name: "Squat Pulse", phase: "main", group: "lower", muscles: ["quads", "glutes"], quiet: true, level: 2, anim: "squat-pulse", period: 900, cue: "Stay low and pulse a few inches without standing up.", breath: "Short even breaths." },
  { id: "jump-squat", name: "Jump Squat", phase: "main", group: "lower", muscles: ["quads", "glutes", "cardio"], quiet: false, level: 3, anim: "jump-squat", period: 1400, quietAlt: "squat-pulse", cue: "Squat, jump, and land softly back into the squat.", breath: "Exhale on the jump." },

  { id: "plank", name: "Forearm Plank", phase: "main", group: "core", muscles: ["core"], quiet: true, level: 1, anim: "plank", period: 2400, cue: "Elbows under shoulders, body straight, glutes gently on.", breath: "Breathe behind the brace." },
  { id: "side-plank", name: "Side Plank", phase: "main", group: "core", muscles: ["core"], quiet: true, level: 2, anim: "side-plank", period: 2400, cue: "Stack the hips and lift them away from the floor.", breath: "Long even breaths." },
  { id: "bicycle-crunch", name: "Bicycle Crunch", phase: "main", group: "core", muscles: ["core"], quiet: true, level: 2, anim: "bicycle", period: 1200, cue: "Opposite elbow to knee, extend the other leg, keep the low back down.", breath: "Exhale on each twist." },
  { id: "dead-bug", name: "Dead Bug", phase: "main", group: "core", muscles: ["core"], quiet: true, level: 1, anim: "dead-bug", period: 2000, cue: "Low back heavy, reach opposite arm and leg without arching.", breath: "Exhale as you reach." },
  { id: "mountain-climber", name: "Mountain Climbers", phase: "main", group: "core", muscles: ["core", "cardio"], quiet: true, level: 2, anim: "mountain-climber", period: 800, cue: "High plank, drive one knee in, then switch.", breath: "Quick steady breaths." },
  { id: "hollow-hold", name: "Hollow Hold", phase: "main", group: "core", muscles: ["core"], quiet: true, level: 3, anim: "hollow-hold", period: 2400, cue: "Low back pressed down, shoulders and legs hovering.", breath: "Small breaths, ribs in." },
  { id: "bird-dog", name: "Bird Dog", phase: "main", group: "core", muscles: ["core", "back"], quiet: true, level: 1, anim: "bird-dog", period: 2000, cue: "Reach opposite arm and leg long, hips square.", breath: "Exhale as you reach." },
  { id: "russian-twist", name: "Russian Twist", phase: "main", group: "core", muscles: ["core"], quiet: true, level: 2, anim: "russian-twist", period: 1400, cue: "Lean back, rotate the ribs side to side, heels light or down.", breath: "Exhale on each twist." },
  { id: "flutter-kick", name: "Flutter Kicks", phase: "main", group: "core", muscles: ["core"], quiet: true, level: 2, anim: "flutter-kick", period: 700, cue: "Low back down, small alternating kicks.", breath: "Keep breathing." },

  { id: "high-knees", name: "High Knees", phase: "main", group: "cardio", muscles: ["cardio"], quiet: false, level: 2, anim: "high-knees", period: 650, quietAlt: "march", cue: "Run tall and punch the knees up.", breath: "Quick rhythm." },
  { id: "burpee", name: "Burpee", phase: "main", group: "cardio", muscles: ["cardio", "chest", "quads"], quiet: false, level: 3, anim: "burpee", period: 2800, quietAlt: "squat-thrust", cue: "Squat, plank, stand, and jump. Land softly.", breath: "Exhale on the stand." },
  { id: "squat-thrust", name: "Squat Thrust", phase: "main", group: "cardio", muscles: ["cardio", "core"], quiet: true, level: 2, anim: "squat-thrust", period: 2200, cue: "Hands down, hop or step to plank, return to squat, stand.", breath: "Exhale as you stand." },
  { id: "skater", name: "Skater Hops", phase: "main", group: "cardio", muscles: ["cardio", "glutes"], quiet: false, level: 2, anim: "skater", period: 1000, quietAlt: "side-lunge", cue: "Bound side to side and land on a soft knee.", breath: "Exhale on each landing." },
  { id: "butt-kicks", name: "Butt Kicks", phase: "main", group: "cardio", muscles: ["cardio", "hamstrings"], quiet: false, level: 1, anim: "butt-kicks", period: 700, quietAlt: "march", cue: "Jog in place and kick the heels toward the glutes.", breath: "Light and quick." },
  { id: "jacks-main", name: "Jumping Jacks", phase: "main", group: "cardio", muscles: ["cardio"], quiet: false, level: 1, anim: "jumping-jack", period: 850, quietAlt: "step-jacks-main", cue: "Jump the feet wide as the arms reach overhead.", breath: "Stay light." },
  { id: "step-jacks-main", name: "Step Jacks", phase: "main", group: "cardio", muscles: ["cardio"], quiet: true, level: 1, anim: "step-jack", period: 1000, cue: "Step wide and reach, then step back in.", breath: "Quiet feet." },

  { id: "childs-pose", name: "Child's Pose", phase: "cooldown", group: "mobility", muscles: ["back"], quiet: true, level: 1, anim: "childs-pose", period: 3200, cue: "Sit the hips to the heels and reach the arms long.", breath: "Slow belly breaths." },
  { id: "cobra", name: "Cobra Stretch", phase: "cooldown", group: "mobility", muscles: ["core"], quiet: true, level: 1, anim: "cobra", period: 3200, cue: "Press the chest up and keep the hips heavy.", breath: "Inhale to lift." },
  { id: "down-dog", name: "Downward Dog", phase: "cooldown", group: "mobility", muscles: ["hamstrings", "shoulders"], quiet: true, level: 1, anim: "down-dog", period: 3200, cue: "Hips high, heels reach down, spine long.", breath: "Breathe into the back body." },
  { id: "hip-flexor", name: "Hip Flexor Stretch", phase: "cooldown", group: "mobility", muscles: ["quads"], quiet: true, level: 1, anim: "hip-flexor", period: 3200, cue: "Half-kneeling, tuck the pelvis and shift forward.", breath: "Exhale into the stretch." },
  { id: "hamstring-stretch", name: "Hamstring Stretch", phase: "cooldown", group: "mobility", muscles: ["hamstrings"], quiet: true, level: 1, anim: "hamstring-stretch", period: 3200, cue: "Hinge with a long spine and soft knees.", breath: "Exhale as you fold." },
  { id: "cat-cow-cool", name: "Cat-Cow", phase: "cooldown", group: "mobility", muscles: ["back", "core"], quiet: true, level: 1, anim: "cat-cow", period: 2800, cue: "Move slowly between rounding and opening the spine.", breath: "Inhale cow, exhale cat." }
];

const BY_ID = new Map(EXERCISES.map((item) => [item.id, item]));

export function exerciseById(id) {
  return BY_ID.get(id) || null;
}

export function libraryFor(options) {
  const quiet = !!(options && options.quiet);
  const maxLevel = options && options.level ? options.level : 3;
  return EXERCISES.filter((item) => {
    if (item.level > maxLevel) return false;
    if (quiet && !item.quiet) return false;
    return true;
  });
}
