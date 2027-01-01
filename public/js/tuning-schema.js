// Every animation "feel" value in one place. Edit live at /tune.html; saved changes go to tuning.json.
// type: num (slider) | curve (cubic-bezier, y may go past 0..1 for overshoot) | path (3D spline points)
const num = (group, label, value, min, max, step) => ({ type: 'num', group, label, value, min, max, step });
const curve = (group, label, ...value) => ({ type: 'curve', group, label, value });
const path = (group, label, value) => ({ type: 'path', group, label, value });

export const SCHEMA = {
  'reel.speed': num('Reel spin', 'Speed (symbols per second)', 26, 8, 60, 1),
  'reel.windupMs': num('Reel spin', 'Wind-up time (ms)', 170, 0, 600, 10),
  'reel.windup': num('Reel spin', 'Wind-up distance (symbols)', 0.28, 0, 1, 0.01),
  'reel.launchStagger': num('Reel spin', 'Delay between reels starting (ms)', 45, 0, 250, 5),
  'reel.firstStopMs': num('Reel spin', 'Spin time before first reel stops (ms)', 620, 100, 3000, 10),
  'reel.staggerMs': num('Reel spin', 'Delay between reels stopping (ms)', 210, 0, 900, 10),
  'reel.stopCells': num('Reel spin', 'Braking distance (symbols)', 4, 3, 10, 0.5),
  'reel.stop': curve('Reel spin', 'Braking curve (overshoot = bounce)', 0.2, 0.74, 0.42, 1.2),
  'reel.thump': num('Reel spin', 'Stop thump (pixels)', 5, 0, 30, 1),
  'reel.teaseMs': num('Reel spin', 'Anticipation: extra spin per reel (ms)', 1700, 0, 5000, 50),
  'reel.teaseSpeed': num('Reel spin', 'Anticipation: speed boost (x)', 1.35, 0.5, 3, 0.05),

  'win.pulse': num('Wins', 'Symbol pop size (x)', 1.17, 1, 1.6, 0.01),
  'win.periodMs': num('Wins', 'Symbol pop period (ms)', 900, 300, 3000, 20),
  'win.curve': curve('Wins', 'Symbol pop curve', 0.3, 1.7, 0.5, 1),
  'win.plate': num('Wins', 'Size of the amount on the reels', 0.3, 0.12, 0.6, 0.01),
  'win.frame': curve('Wins', 'Winning frame pop curve', 0.3, 0, 0.3, 1.5),
  'banner.letterMs': num('Wins', 'Big words: delay between letters (ms)', 32, 0, 120, 2),
  'win.lineMs': num('Wins', 'Time on each winning line (ms)', 1300, 300, 4000, 50),
  'win.countMs': num('Wins', 'Count-up base time (ms)', 700, 100, 4000, 50),
  'win.countPerX': num('Wins', 'Extra count-up per 1x bet (ms)', 110, 0, 600, 10),
  'win.countCurve': curve('Wins', 'Count-up curve', 0.3, 0, 0.6, 1),
  'win.bigX': num('Wins', 'Big win starts at (x bet)', 10, 3, 50, 1),
  'reel.idleSec': num('Reels', 'Resting reels: a character moves every (seconds, 0 = never)', 5, 0, 60, 0.5),
  'luck.runMs': num('Luck has arrived', 'Time to run across the screen (ms)', 3400, 1000, 9000, 50),
  'luck.run': curve('Luck has arrived', 'Run curve (slower in the middle)', 0.28, 0.42, 0.72, 0.58),
  'luck.size': num('Luck has arrived', 'Runner size (x)', 1, 0.5, 1.6, 0.05),
  'luck.lead': num('Luck has arrived', 'How far behind him the explorer is (x runner size)', 0.62, 0.3, 1.5, 0.02),
  'luck.ball': num('Luck has arrived', 'Scorpion Palace boulder: size (x runner size)', 0.55, 0.2, 1, 0.02),
  'luck.ballHop': num('Luck has arrived', 'Scorpion Palace boulder: bounce (x its size)', 0.16, 0, 0.6, 0.02),
  'luck.stride': num('Luck has arrived', 'Stride length (x runner size)', 0.62, 0.3, 1.5, 0.02),
  'luck.bounce': num('Luck has arrived', 'Bounce height (x runner size)', 0.07, 0, 0.3, 0.01),
  'luck.spill': num('Luck has arrived', 'Sparks shed per step', 5, 0, 20, 1),
  'luck.pauseMs': num('Luck has arrived', 'Pause after the losing spin, before the surprise (ms)', 650, 0, 4000, 50),
  'luck.leap': num('Luck has arrived', 'Leap onto the reel (x runner size)', 0.3, 0, 1, 0.02),
  'luck.nudgeMs': num('Luck has arrived', 'Reel moves on by one (ms)', 1500, 200, 6000, 50),
  'luck.nudge': curve('Luck has arrived', 'Reel move curve (over 1 = drops in and bounces)', 0.7, 0, 0.4, 1.2),
  'luck.holdMs': num('Luck has arrived', 'Show what he won you (ms)', 1500, 200, 6000, 50),
  'win.coins': num('Wins', 'Stud fountain density', 1, 0, 3, 0.1),

  'pearl.landScale': num('Hold & Spin', 'Chest slam start size (x)', 1.6, 1, 3, 0.05),
  'pearl.landMs': num('Hold & Spin', 'Chest slam time (ms)', 380, 100, 1500, 10),
  'pearl.land': curve('Hold & Spin', 'Chest slam curve', 0.5, 0, 0.3, 1.5),
  'hold.spinMs': num('Hold & Spin', 'Respin time (ms)', 850, 200, 3000, 10),
  'hold.staggerMs': num('Hold & Spin', 'Delay between cells stopping (ms)', 60, 0, 300, 5),
  'hold.lastTeaseMs': num('Hold & Spin', 'Extra suspense on the last two places (ms)', 900, 0, 4000, 50),
  'hold.finalMs': num('Hold & Spin', 'Very last place: how long it spins (ms)', 2800, 500, 8000, 50),
  'hold.drums': num('Hold & Spin', 'Very last place: drum loudness (1 = a little louder than the band)', 1, 0, 2, 0.05),
  'hold.windupMs': num('Hold & Spin', 'Villain throws chests: swinging his arm back (ms)', 750, 200, 3000, 10),
  'hold.throwMs': num('Hold & Spin', 'Villain throws chests: flight time (ms)', 620, 150, 2500, 10),
  'hold.collectMs': num('Hold & Spin', 'Collect: flight time per chest (ms)', 430, 100, 1500, 10),
  'hold.collectGapMs': num('Hold & Spin', 'Collect: gap between chests (ms)', 260, 40, 1000, 10),
  'hold.collectArc': num('Hold & Spin', 'Collect: arc height (x screen)', 0.14, 0, 0.5, 0.01),
  'hold.collect': curve('Hold & Spin', 'Collect flight curve', 0.6, -0.3, 0.7, 1),

  'dragon.everywhere': num('Dragon', 'Flies in the background: 0 = only at the celebration, once he is free, 1 = every place', 0, 0, 1, 1),
  'dragon.lapSec': num('Dragon', 'Seconds per round trip', 26, 6, 90, 0.5),
  'dragon.size': num('Dragon', 'Size', 2, 0.3, 4, 0.05),
  'dragon.flapHz': num('Dragon', 'Wing beats per second', 0.85, 0.1, 4, 0.05),
  'dragon.flapSize': num('Dragon', 'Wing beat size', 0.9, 0, 1.5, 0.02),
  'dragon.flap': curve('Dragon', 'Wing beat curve (one stroke)', 0.45, -0.1, 0.35, 1.1),
  'dragon.bob': num('Dragon', 'Lift with each wing beat', 0.35, 0, 2, 0.05),
  'dragon.bank': num('Dragon', 'Lean into turns', 1, 0, 3, 0.05),
  'dragon.wave': num('Dragon', 'Tail swing size', 0.4, 0, 1.5, 0.02),
  'dragon.waveFreq': num('Dragon', 'Tail curl', 0.7, 0, 3, 0.05),
  'dragon.waveSpeed': num('Dragon', 'Tail speed', 2.6, 0, 10, 0.1),
  // out: left to right behind the villain, off the screen; back: higher and further behind
  'dragon.path': path('Dragon', 'Flight path (round trip)', [
    [-14, 4.6, -4.4],
    [-7, 4.7, -4.2],
    [0, 5.3, -4.2],
    [7, 5.6, -4.4],
    [14, 6.2, -5],
    [17.5, 7, -7],
    [13, 7.6, -8.6],
    [6, 7.6, -8.4],
    [0, 8, -8.2],
    [-6, 7.5, -8.4],
    [-13, 6.8, -8.2],
    [-17.5, 5.6, -6.2],
  ]),
  'dragon.strikeMs': num('Dragon', 'Strike: lunge time (ms)', 1100, 200, 3000, 20),
  'dragon.strikeSize': num('Dragon', 'Strike: size', 1.5, 0.4, 3, 0.02),
  'dragon.strikeHold': num('Dragon', 'Strike: hold time (ms)', 1100, 0, 4000, 50),
  'dragon.strike': curve('Dragon', 'Strike curve', 0.6, -0.25, 0.3, 1.12),
  'dragon.headX': num('Dragon', 'Strike: head, distance from the middle', 0.06, -0.3, 0.4, 0.01),
  'dragon.headY': num('Dragon', 'Strike: head height (0 = top, 1 = at the reels)', 0.24, 0, 1, 0.02),
  'dragon.strikeDist': num('Dragon', 'Strike: distance from you (studs)', 10, 5, 16, 0.25),
  'dragon.strikeTurn': num('Dragon', 'Strike: turn toward profile', 0.5, -1.6, 1.6, 0.02),
  'dragon.strikePath': path('Dragon', 'Lunge in the finale (last point = the lunge)', [
    [-3.8, 6.4, -1.0],
    [-3.0, 5.2, 2.6],
    [-1.6, 3.9, 5.0],
    [0.3, 3.35, 6.6],
  ]),

  'emperor.close': num('Chang Wu + guardian', 'Villains: how close (1 = fills the space)', 1, 0.4, 1.5, 0.02),
  'emperor.height': num('Chang Wu + guardian', 'Villains: height', 0, -4, 4, 0.05),
  'acts.everySec': num('Chang Wu + guardian', 'Rests this long before doing something new (seconds, 0 = never moves)', 16, 0, 120, 1),
  'acts.closeSize': num('Chang Wu + guardian', 'Monsters up close: size (1 = fills the space above the reels)', 0.76, 0.4, 1.2, 0.02),
  'wheel.spinMs': num('Treasure wheel', 'The wheel turns for (ms)', 5600, 1000, 15000, 100),
  'wheel.spin': curve('Treasure wheel', 'How it slows down', 0.12, 0.62, 0.2, 1),
  'over.sadMs': num('Game over', 'The explorers hang their heads for (ms)', 1500, 0, 8000, 100),
  'over.zoom': num('Game over', 'How close the picture starts on them', 3.6, 0, 6, 0.1),
  'over.fearMs': num('Game over', 'They stare up at him before they run (ms)', 1100, 0, 4000, 50),
  'over.riseMs': num('Game over', 'The villain climbs out of the pit in (ms)', 1900, 200, 4000, 50),
  'over.villain': num('Game over', 'Size of the villain (1 = from the logos down to the reels)', 0.8, 0.4, 1.4, 0.05),
  'over.runners': num('Game over', 'Size of the running explorers (part of the height above the reels)', 0.46, 0.2, 0.9, 0.02),
  'over.runMs': num('Game over', 'The explorers run there and back in (ms)', 2900, 1000, 9000, 100),
  'over.aimMs': num('Game over', 'The villain takes aim for (ms)', 420, 0, 3000, 20),
  'over.clapSec': num('Game over', 'Lord Sinister can be heard clapping for (seconds)', 7, 0, 60, 1),
  'over.light': num('Game over', 'Light in the cave (lower = darker)', 1, 0.3, 2.5, 0.05),
  'over.reels': num('Game over', 'How dark the reels go (1 = black)', 0.72, 0, 1, 0.02),
  'over.saverMs': num('Game over', 'Wager Saver: the stud slides for (ms)', 3200, 500, 10000, 100),
  'acts.humanSize': num(
    'Chang Wu + guardian',
    'Human villains in front of the signs: size (1 = as at their own place)',
    1.08,
    0.7,
    1.6,
    0.02,
  ),
  'acts.staySec': num('Chang Wu + guardian', 'Stays close, watching you, for (seconds)', 7, 1, 60, 0.5),
  'acts.handCurl': num(
    'Chang Wu + guardian',
    'Hands on the reels: how far they fold over the edge (3.1 = opening straight down)',
    2.9,
    1,
    3.4,
    0.05,
  ),
  'acts.handY': num('Chang Wu + guardian', 'Hands on the reels: height (less = higher)', -6, -12, 5, 0.1),
  'acts.clapHz': num('Chang Wu + guardian', 'Golf clap: claps a second', 2.1, 0.5, 5, 0.1),
  'acts.clapUp': num('Chang Wu + guardian', 'Golf clap, monsters up close: how much taller they stand', 0.4, 0, 4, 0.05),
  'acts.clapY': num('Chang Wu + guardian', 'Golf clap, monsters: height of the hands', 0.1, -2, 2, 0.05),
  'acts.clapZ': num('Chang Wu + guardian', 'Golf clap, monsters: how far in front', 1.75, 0.5, 3, 0.05),
  'acts.handGap': num(
    'Chang Wu + guardian',
    'Hands on the reels: how far apart (1 = out at the ends of the frame, or between the signs on a wide screen)',
    1,
    0.6,
    2.2,
    0.05,
  ),
  'acts.torso': num('Chang Wu + guardian', 'Monsters holding the reels: how high they pull themselves up (studs)', 1.35, 0, 3, 0.05),
  'acts.handLean': num('Chang Wu + guardian', 'Hands on the reels: how far they lean in towards him', 0, -1, 1.2, 0.05),
  'acts.arch': num('Chang Wu + guardian', 'Monsters holding the reels: how far the arms bow outwards', 1, 0, 2, 0.05),
  'acts.handSize': num('Chang Wu + guardian', 'Hands on the reels: size', 0.95, 0.4, 1.5, 0.02),
  'acts.reach': num('Chang Wu + guardian', 'Monsters holding the reels: how far the arms reach towards you', 1.3, 0, 4, 0.1),
  'acts.riseMs': num('Chang Wu + guardian', 'Monsters: climb up over the reels, hands first (ms)', 1900, 600, 8000, 50),
  'acts.growlSec': num('Chang Wu + guardian', 'Growls at most every (seconds)', 14, 2, 120, 1),
  'chase.everySec': num('Chang Wu + guardian', 'Chases the explorer about every (seconds, 0 = never)', 40, 0, 300, 5),
  'chase.ms': num('Chang Wu + guardian', 'Chase: time to cross (ms)', 4200, 1500, 12000, 100),
  'chase.heavy': num('Chang Wu + guardian', 'Chase: monsters are this much slower (x)', 1.35, 1, 3, 0.05),
  'chase.gap': num('Chang Wu + guardian', 'Chase: head start (studs)', 4.4, 2, 12, 0.2),
  'chase.height': num('Chang Wu + guardian', 'Chase: height on screen', 0.6, -2, 3, 0.1),
  'chase.duckMs': num('Chang Wu + guardian', 'Chase: duck down and pop up (ms)', 480, 100, 2000, 20),
  'emperor.idle': num('Chang Wu + guardian', 'Idle sway', 1, 0, 3, 0.05),
  'emperor.gestureMs': num('Chang Wu + guardian', 'Gesture time (ms)', 620, 150, 2500, 10),
  'emperor.gesture': curve('Chang Wu + guardian', 'Gesture curve', 0.4, -0.4, 0.3, 1.45),
  'emperor.capeWind': num('Chang Wu + guardian', 'Cape movement', 1, 0, 3, 0.05),

  'weather.amount': num('Weather', 'How much falls', 1, 0, 1, 0.02),
  'weather.wind': num('Weather', 'Wind strength', 1, 0, 3, 0.05),
  'weather.fall': num('Weather', 'Fall speed', 1, 0, 3, 0.05),

  'map.travelMs': num('Map travel', 'Trail drawing time (ms)', 2100, 300, 6000, 50),
  'map.travel': curve('Map travel', 'Trail drawing curve', 0.45, 0, 0.3, 1),
  'map.unfoldMs': num('Map travel', 'Map unfold time (ms)', 650, 100, 2500, 10),
  'map.unfold': curve('Map travel', 'Map unfold curve', 0.3, 0, 0.3, 1.18),
  'map.burnMs': num('Map travel', 'Burn-away time (ms)', 1500, 200, 4000, 50),
  'map.burn': curve('Map travel', 'Burn-away curve', 0.6, 0, 0.7, 0.8),
  'card.inMs': num('Map travel', 'Villain card: arrive (ms)', 700, 100, 3000, 10),
  'card.in': curve('Map travel', 'Villain card: arrive curve', 0.2, 0.7, 0.3, 1),
  'card.flipMs': num('Map travel', 'Villain card: flip (ms)', 620, 100, 3000, 10),
  'card.flip': curve('Map travel', 'Villain card: flip curve', 0.5, 0, 0.3, 1.35),
  'map.cardMs': num('Map travel', 'Guardian card time (ms)', 3000, 0, 8000, 100),

  'sound.music': num('Sound', 'Music loudness', 1, 0, 2, 0.05),
  'radio.level': num('Bonus radio', 'Bonus song loudness', 1, 0, 3, 0.05),
  'radio.speed': num('Bonus radio', 'Bonus song speed (x)', 1, 0.7, 1.5, 0.01),
  'radio.old': num('Bonus radio', 'How old the radio sounds (0 = clean)', 1, 0, 1.5, 0.05),
  'radio.hiss': num('Bonus radio', 'Radio static (x)', 1, 0, 4, 0.1),
  'sound.own': num('Sound', 'Your own music file (x)', 1.2, 0, 8, 0.1),
  'sound.jungle': num('Sound', 'Opening music in the jungle, beside the other music (x)', 1.4, 0, 4, 0.1),
  'sound.wind': num('Sound', 'Wind and gusts loudness', 0.8, 0, 2, 0.05),
  'sound.life': num('Sound', 'Animals and place sounds loudness', 0.7, 0, 2, 0.05),

  'loot.popMs': num('Loot and finale', 'Loot reveal: pop-in time (ms)', 620, 100, 2500, 10),
  'loot.pop': curve('Loot and finale', 'Loot reveal: pop-in curve', 0.3, 0, 0.25, 1.6),
  'loot.holdMs': num('Loot and finale', 'Loot reveal: hold time (ms)', 1700, 200, 6000, 50),
  'loot.flyMs': num('Loot and finale', 'Loot flight to the trail (ms)', 750, 100, 2500, 10),
  'loot.fly': curve('Loot and finale', 'Loot flight curve', 0.6, -0.35, 0.6, 1),
  'attract.floatMs': num('Loot and finale', 'Idle: the prize floats to the middle (ms)', 1500, 300, 5000, 50),
  'attract.float': curve('Loot and finale', 'Idle: prize float curve', 0.45, 0, 0.2, 1.08),
  'attract.holdMs': num('Loot and finale', 'Idle: the prize hangs in the middle for (ms)', 5200, 500, 20000, 100),
  'film.panelMs': num('Loot and finale', 'Idle comic strip: each panel shows for (ms, 0 = no strip)', 3600, 0, 12000, 100),
  'finale.riseMs': num('Loot and finale', 'Finale: camera moves in on the Guardian (ms)', 1600, 200, 5000, 50),
  'finale.orbitMs': num('Loot and finale', 'Finale: wait before the treasures go home (ms)', 1100, 0, 5000, 50),
  'finale.diveMs': num('Loot and finale', 'Finale: each piece dives (ms)', 520, 100, 2000, 10),
  'finale.dive': curve('Loot and finale', 'Finale: dive curve', 0.6, -0.4, 0.75, 1),
  'finale.gapMs': num('Loot and finale', 'Finale: pause between pieces (ms)', 230, 0, 1500, 10),
  'finale.wakeMs': num('Loot and finale', 'Finale: Guardian wakes (ms)', 1300, 200, 5000, 50),
  'finale.rumbleMs': num('Loot and finale', 'Finale: the temple shakes for (ms)', 2300, 500, 6000, 50),
  'finale.fallMs': num('Loot and finale', 'Finale: the wall falls for (ms) before the dust covers it', 1150, 300, 4000, 50),
  'finale.revealMs': num('Loot and finale', 'Finale: camera moves in on the dragon (ms)', 5000, 500, 12000, 100),

  'cam.push': num('Camera', 'Push-in distance', 2.4, 0, 6, 0.1),
  'cam.pushMs': num('Camera', 'Push-in time (ms)', 1100, 200, 4000, 20),
  'cam.curve': curve('Camera', 'Push-in curve', 0.5, 0, 0.2, 1),
  'cam.drift': num('Camera', 'Idle drift', 1, 0, 4, 0.05),
  'cam.shake': num('Camera', 'Impact shake', 1, 0, 4, 0.05),

  'scene.heroFirst': num(
    'Chang Wu + guardian',
    'Tygurah, the Yeti and Jun-Chi stay hidden until the story before the bonus; the adventurer stands in front till then (0 = they are always there). From the next place on',
    1,
    0,
    1,
    1,
  ),
  'theft.speed': num('Stories: the gems', 'How fast the scenes play (x)', 1, 0.5, 3, 0.05),
  'theft.wide': num('Stories: the gems', 'Cinema picture: how many times as wide as high', 1.85, 1.2, 2.6, 0.05),
  'theft.roll': num('Stories: the gems', 'How far the picture tips over when Tygurah is first seen (degrees)', 30, -60, 60, 1),
  'intro.ms': num(
    'Stories: the gems',
    "The monster's card when it first shows up: how long it stays (ms, 0 = no card)",
    1700,
    0,
    8000,
    100,
  ),
  'theft.dizzy': num('Stories: the gems', 'How much a monster or villain sways when he sees stars', 1, 0, 3, 0.05),

  'flight.size': num('Everest airlift', 'Size of Dr. Kilroy and the balloon', 1, 0.5, 1.6, 0.02),
  'flight.high': num('Everest airlift', 'How high the basket hangs above the reels', 1.05, -1, 5, 0.05),
  'flight.tilt': num('Everest airlift', 'How far we look up at the balloon from below (degrees)', 32, 0, 60, 1),
  'flight.planeSec': num('Everest airlift', "Lord Sinister's biplane: a pass about every (sec)", 17, 4, 300, 1),
  'flight.speed': num('Everest airlift', 'How fast the mountains pass', 1, 0, 6, 0.05),
  'flight.sway': num('Everest airlift', 'Swaying in the wind', 1, 0, 3, 0.05),
  'flight.riseMs': num('Everest airlift', 'The balloon comes up over the screen (ms)', 1700, 600, 5000, 50),
  'flight.holdMs': num('Everest airlift', 'Nothing but balloon (ms)', 1500, 200, 5000, 50),

  'wall.ms': num('Booby trap transition', 'Collapse time (ms)', 2100, 600, 5000, 20),
  'wall.holdMs': num('Booby trap transition', 'Buried time (ms)', 1500, 200, 5000, 50),
  'wall.drop': curve('Booby trap transition', 'Stone drop curve', 0.55, 0, 0.9, 0.7),
};

export function bezier([x1, y1, x2, y2]) {
  const f = (a, b, t) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0,
      hi = 1,
      t = x;
    for (let i = 0; i < 22; i++) {
      if (f(x1, x2, t) < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return f(y1, y2, t);
  };
}

export function validValue(key, v) {
  if (/^mix\.[\w-]{1,60}$/.test(key)) return typeof v === 'number' && v >= 0 && v <= 4; // how loud one recording is, set on the Dev tools page
  const s = SCHEMA[key];
  if (!s) return false;
  const n = (x) => typeof x === 'number' && Number.isFinite(x);
  if (s.type === 'num') return n(v) && v >= s.min && v <= s.max;
  if (s.type === 'curve')
    return (
      Array.isArray(v) && v.length === 4 && v.every((x) => n(x) && x > -5 && x < 5) && v[0] >= 0 && v[0] <= 1 && v[2] >= 0 && v[2] <= 1
    );
  return (
    Array.isArray(v) &&
    v.length >= 4 &&
    v.length <= 20 &&
    v.every((p) => Array.isArray(p) && p.length === 3 && p.every((x) => n(x) && Math.abs(x) < 50))
  );
}
