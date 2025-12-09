
export enum ViewState {
  HOME = 'HOME',
  MAP = 'MAP',
  GAME = 'GAME',
  QUESTS = 'QUESTS',
  EVENTS = 'EVENTS',
  PROFILE = 'PROFILE',
  SHOP = 'SHOP',
  BATTLE_PASS = 'BATTLE_PASS',
  SETTINGS = 'SETTINGS',
}

export enum GemType {
  RED = 'RED',
  BLUE = 'BLUE',
  GREEN = 'GREEN',
  YELLOW = 'YELLOW',
  PURPLE = 'PURPLE',
  ORANGE = 'ORANGE',
  EMPTY = 'EMPTY',
  BOMB = 'BOMB',
}

export enum PowerUpType {
  BOMB = 'BOMB',
  ELECTRIC = 'ELECTRIC',
  COLOR_DRAIN = 'COLOR_DRAIN',
  SHUFFLE = 'SHUFFLE',
  HAMMER = 'HAMMER',
}

export enum ObstacleType {
  NONE = 'NONE',
  BOX = 'BOX',           // الصناديق (Crates) - تحتاج ضربة أو مطابقة بجانبها
  ICE = 'ICE'            // الجواهر المجمدة (Frozen Gems) - تحتاج مطابقة الجوهرة نفسها
}

export enum GoalType {
  SCORE = 'SCORE',
  COLLECT = 'COLLECT',           // جمع ألوان محددة
  DESTROY = 'DESTROY',           // تدمير عوائق (صناديق/جليد)
  USE_BOOSTER = 'USE_BOOSTER',   // استخدام معززات
  MATCH_TOTAL = 'MATCH_TOTAL',   // مطابقة عدد معين
  CREATE_BOOSTER = 'CREATE_BOOSTER', // إنشاء معززات
  WIN_LEVEL = 'WIN_LEVEL',       // الفوز بمرحلة
  DEFEAT_BOSS = 'DEFEAT_BOSS',   // هزيمة البوس
  CREATE_BOMBS = 'CREATE_BOMBS', // إنشاء قنابل
  // أهداف جديدة مثل Candy Crush
  DROP_INGREDIENT = 'DROP_INGREDIENT',   // إنزال مكونات للأسفل
  CLEAR_JELLY = 'CLEAR_JELLY',           // إزالة كل الجيلي
  SPREAD_JAM = 'SPREAD_JAM',             // نشر المربى
  BREAK_CHOCOLATE = 'BREAK_CHOCOLATE',   // تحطيم الشوكولاتة
  FREE_BEARS = 'FREE_BEARS',             // تحرير الدببة من العسل
  COLLECT_ORDERS = 'COLLECT_ORDERS'      // جمع طلبات محددة (متعددة الألوان)
}

export enum QuestTimeFrame {
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY'
}

export enum GameStatus {
  PLAYING = 'PLAYING',
  OUT_OF_MOVES = 'OUT_OF_MOVES',
  WON = 'WON',
  LOST = 'LOST'
}

export interface Goal {
  type: GoalType;
  target: number;
  targetItem?: GemType | ObstacleType | PowerUpType | string;
}

export interface Tile {
  id: string;
  x: number;
  y: number;
  type: GemType;
  obstacle: ObstacleType;
  layerHP: number;
  durability?: number;
  isMatched: boolean;
  powerUp?: PowerUpType;
  isSwapping?: boolean;
  isFalling?: boolean;
  isMissileTarget?: boolean;
  swapOffset?: { x: number, y: number };
  isInvalidSwap?: boolean;
  slideAnim?: 'left' | 'right';
  isCrumbling?: boolean;
  isPowerUpSpawning?: boolean;
}

export interface LevelConfig {
  id: number;
  moves: number;
  goals: Goal[];
  colors: GemType[];
  difficulty: number;
  obstacleDensity?: number;
  allowedObstacles?: ObstacleType[];
  layout?: 'CLASSIC' | 'CORNERS_BLOCKED' | 'CENTER_BLOCKED' | 'CHECKERBOARD';
  isBossLevel?: boolean; // Trigger Boss UI
  bossHp?: number;
  bossImageUrl?: string;
}

export interface BPMission {
  id: string;
  description: string;
  target: number;
  current: number;
  xpReward: number;
  coinReward: number;
  gemReward: number;
  claimed: boolean;
  type: GoalType;
  targetItem?: any;
  timeFrame: QuestTimeFrame;
}

export interface BossState {
  isActive: boolean;
  startTime: number;
  endTime: number;
  currentHp: number;
  maxHp: number;
  attemptsToday: number;
  lastAttemptDate: number; // Timestamp of the day (midnight)
}

export interface GameEvent {
  id: string;
  name: string;
  description: string;
  rewards: {
    coins: number;
    gems: number;
    boosters: { [key in PowerUpType]?: number };
  };
  startTime: number;
  endTime: number;
  active: boolean;
  type: "xp" | "bomb" | "color" | "boss" | "special";
}

export enum UltimateType {
  MISSILE = 'MISSILE',
  MACHINE_GUN = 'MACHINE_GUN',
  LASER = 'LASER',
  ORB = 'ORB',
  LASER_BEAM = 'LASER_BEAM',
  ORB_EXPLOSION = 'ORB_EXPLOSION'
}

export interface UserProgress {
  user_id?: string;
  username?: string;
  email?: string;
  picture?: string;
  isGuest?: boolean;

  level: number;
  xp: number;
  coins: number;
  gems: number;
  lives: number;
  maxLives: number;
  lastLifeRegen: number;

  infiniteHearts: boolean;
  subscriptionActive: boolean;
  subscriptionExpiresAt: number;
  lastDailySubscriptionReward: number;

  lastFreeLuckySpin: number;
  lastBossFight: number; // Legacy: Timestamp of last boss victory (keep for compatibility or migrate)

  maxMapLevel: number;
  stars: number;
  levelStars: { [levelId: number]: number }; // Track stars earned for each level
  completedLevels: number[];
  extraMovesCost?: number;
  inventory: {
    [key in PowerUpType]: number;
  };

  // Ultimate Ability
  ultimateCharge: number; // 0 to 100
  unlockedUltimates: UltimateType[];
  selectedUltimate: UltimateType;

  // Battle Pass
  bpLevel: number; // 1 to 100
  bpXp: number; // Current XP in this level
  isPremiumPass: boolean;
  premiumPassActivationDate?: number;
  bpClaimedFree: number[]; // List of claimed level IDs
  bpClaimedPremium: number[]; // List of claimed level IDs
  bpMissions: BPMission[];
  bpLastReset: number;

  // New Boss System
  bossState: BossState;

  // Boss Daily Attempts
  bossAttempts?: number;
  bossLastResetTimestamp?: number;

  // Daily Login Rewards
  lastDailyLoginReward?: number;
  dailyLoginStreak?: number;
  dailyLoginDay?: number;
  lastDailyClaimTimestamp?: number;
  currentWeeklyGoldBase?: number;
  currentWeeklyBoosterBase?: number;
  currentCycleMultiplierGold?: number;
  currentCycleMultiplierBoosters?: number;

  // Game Events
  currentEvent?: GameEvent;
  currentActiveEvents?: GameEvent[];
  xpBonusEvents?: string[];

  // Event Progress Tracking
  eventProgress?: {
    [eventId: string]: {
      current: number;
      target: number;
      completed: boolean;
      completedAt?: number;
    };
  };

  // Track completed boss fights
  completedBossFights?: string[];

  // Limited-Time Deals
  lastBoosterSale?: number;
  happyHourStart?: number;
  consecutiveWins?: number;
  levelRushActive?: boolean;
  levelRushExpiry?: number;

  // Leaderboard Rewards
  lastDailyRewardDate?: string; // YYYY-MM-DD format
}

export interface Quest {
  id: string;
  timeFrame: QuestTimeFrame;
  description: string;
  type: GoalType;
  target: number;
  current: number;
  targetItem?: any;
  rewardCoins: number;
  rewardGems: number;
  claimed: boolean;
  expiresAt: number;
}

export interface LeaderboardEntry {
  id?: string;
  user_id: string;
  username: string;
  score: number;
  created_at?: string;
  rank?: number; // Optional for UI display
}

export const BOSS_LEVEL_ID = 9999;
