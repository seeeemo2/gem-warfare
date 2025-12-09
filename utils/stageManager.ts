import { GemType, ObstacleType, LevelConfig, GoalType, Goal } from '../types';
import { BOSS_STATS, BOSS_IMAGE_URL, BOSS_LEVEL_ID } from '../constants';

/**
 * نظام مراحل احترافي مثل Candy Crush
 * - تنوع كبير في الأهداف
 * - تدرج صعوبة محسوب
 * - مراحل خاصة (بوس، تحدي، حدث)
 */

// 10 Example Levels with Specific Objectives
const FIXED_LEVELS: Record<number, Partial<LevelConfig>> = {
    1: {
        moves: 35,
        goals: [
            { type: GoalType.SCORE, target: 10000 },
            { type: GoalType.COLLECT, target: 20, targetItem: GemType.RED },
            { type: GoalType.COLLECT, target: 15, targetItem: GemType.GREEN },
            { type: GoalType.COLLECT, target: 10, targetItem: GemType.YELLOW },
            { type: GoalType.USE_BOOSTER, target: 2 },
            { type: GoalType.CREATE_BOOSTER, target: 3, targetItem: 'BOMB' }, // Using string 'BOMB' to match GameView logic, or PowerUpType if imported
            { type: GoalType.CREATE_BOOSTER, target: 2, targetItem: 'LIGHTNING' }
        ],
        allowedObstacles: [],
        obstacleDensity: 0,
        colors: [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW, GemType.PURPLE],
        layout: 'CLASSIC'
    },
    2: {
        moves: 20,
        goals: [
            { type: GoalType.COLLECT, target: 20, targetItem: GemType.RED }
        ],
        allowedObstacles: [],
        colors: [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW, GemType.PURPLE],
        layout: 'CLASSIC'
    },
    3: {
        moves: 25,
        goals: [
            { type: GoalType.DESTROY, target: 10, targetItem: ObstacleType.ICE }
        ],
        allowedObstacles: [ObstacleType.ICE],
        obstacleDensity: 0.3,
        colors: [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW],
        layout: 'CLASSIC'
    },
    4: {
        moves: 25,
        goals: [
            { type: GoalType.COLLECT, target: 30, targetItem: GemType.YELLOW },
            { type: GoalType.SCORE, target: 5000 }
        ],
        allowedObstacles: [ObstacleType.BOX],
        obstacleDensity: 0.1,
        colors: [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW, GemType.PURPLE],
        layout: 'CORNERS_BLOCKED'
    },
    5: {
        moves: 30,
        goals: [
            { type: GoalType.DESTROY, target: 15, targetItem: ObstacleType.BOX },
            { type: GoalType.DESTROY, target: 5, targetItem: ObstacleType.ICE }
        ],
        allowedObstacles: [ObstacleType.BOX, ObstacleType.ICE],
        obstacleDensity: 0.4,
        colors: [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW, GemType.ORANGE],
        layout: 'CLASSIC'
    },
    6: {
        moves: 30,
        goals: [
            { type: GoalType.DESTROY, target: 8, targetItem: ObstacleType.BOX }
        ],
        allowedObstacles: [ObstacleType.BOX],
        obstacleDensity: 0.2,
        colors: [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW, GemType.PURPLE],
        layout: 'CHECKERBOARD'
    },
    7: {
        moves: 35,
        goals: [
            { type: GoalType.DESTROY, target: 12, targetItem: ObstacleType.ICE }
        ],
        allowedObstacles: [ObstacleType.ICE],
        obstacleDensity: 0.3,
        colors: [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW],
        layout: 'CLASSIC'
    },
    8: {
        moves: 40,
        goals: [
            { type: GoalType.SCORE, target: 20000 }
        ],
        allowedObstacles: [],
        colors: [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW, GemType.PURPLE],
        layout: 'CLASSIC'
    },
    9: {
        moves: 30,
        goals: [
            { type: GoalType.USE_BOOSTER, target: 5 }, // Generic booster usage
            { type: GoalType.SCORE, target: 10000 }
        ],
        allowedObstacles: [ObstacleType.BOX],
        obstacleDensity: 0.2,
        colors: [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW, GemType.PURPLE, GemType.ORANGE],
        layout: 'CENTER_BLOCKED'
    },
    10: {
        moves: 45,
        goals: [
            { type: GoalType.DESTROY, target: 10, targetItem: ObstacleType.BOX },
            { type: GoalType.COLLECT, target: 30, targetItem: GemType.RED },
            { type: GoalType.COLLECT, target: 30, targetItem: GemType.BLUE }
        ],
        allowedObstacles: [ObstacleType.BOX, ObstacleType.ICE],
        obstacleDensity: 0.35,
        colors: [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW, GemType.PURPLE],
        layout: 'CLASSIC'
    }
};

// أنواع المراحل المختلفة
type LevelType = 
    | 'SCORE_ATTACK'      // الوصول لنقاط معينة
    | 'COLLECT_COLORS'    // جمع ألوان محددة
    | 'BREAK_OBSTACLES'   // تحطيم العوائق
    | 'MIXED_ORDERS'      // طلبات متعددة
    | 'TIMED_CHALLENGE'   // تحدي بالوقت
    | 'HARD_MODE'         // مرحلة صعبة
    | 'BOSS_FIGHT';       // قتال بوس

// تعريف فصول المراحل (كل 15 مرحلة = فصل جديد)
interface Chapter {
    name: string;
    startLevel: number;
    endLevel: number;
    theme: string;
    newMechanic?: string;
}

const CHAPTERS: Chapter[] = [
    { name: 'بداية الرحلة', startLevel: 1, endLevel: 15, theme: 'candy_land', newMechanic: 'الأساسيات' },
    { name: 'غابة الحلوى', startLevel: 16, endLevel: 30, theme: 'candy_forest', newMechanic: 'الجليد' },
    { name: 'جبال الشوكولاتة', startLevel: 31, endLevel: 45, theme: 'chocolate_mountain', newMechanic: 'الصناديق' },
    { name: 'بحر الكراميل', startLevel: 46, endLevel: 60, theme: 'caramel_sea', newMechanic: 'المكونات' },
    { name: 'قلعة السكر', startLevel: 61, endLevel: 75, theme: 'sugar_castle', newMechanic: 'تحدي' },
    { name: 'كهوف العسل', startLevel: 76, endLevel: 90, theme: 'honey_caves', newMechanic: 'مختلط' },
    { name: 'مملكة الحلوى', startLevel: 91, endLevel: 105, theme: 'candy_kingdom', newMechanic: 'صناديق وجليد' },
    { name: 'أرض الأحلام', startLevel: 106, endLevel: 120, theme: 'dream_land', newMechanic: 'مختلط' },
];

export class StageManager {
    
    // ========== حساب النقاط المطلوبة ==========
    static calculateScoreTarget(level: number): number {
        // المراحل الأولى (1-20) سهلة، ثم تزداد تدريجياً بعد ذلك
        if (level <= 5) return 2500 + (level * 400);
        if (level <= 10) return 4500 + (level * 600);
        if (level <= 20) return 8000 + (level * 700);
        if (level <= 30) return 12000 + (level * 900);
        if (level <= 50) return 20000 + (level * 1200);
        if (level <= 100) return 40000 + (level * 1500);
        return 80000 + (level * 2000);
    }

    // ========== حساب عدد الحركات ==========
    static calculateMoves(level: number, levelType: LevelType): number {
        // الحركات الأساسية حسب نوع المرحلة
        const baseMoves: Record<LevelType, number> = {
            'SCORE_ATTACK': 25,
            'COLLECT_COLORS': 30,
            'BREAK_OBSTACLES': 30,
            'MIXED_ORDERS': 35,
            'TIMED_CHALLENGE': 20,
            'HARD_MODE': 25,
            'BOSS_FIGHT': 50
        };

        // في قتال البوس، اللاعب يحصل دائماً على 50 حركة لكل محاولة
        if (levelType === 'BOSS_FIGHT') {
            return 50;
        }

        let moves = baseMoves[levelType];

        // تعديل حسب المستوى (1-20 سهلة، بعدها تبدأ تقل الحركات تدريجياً)
        if (level <= 10) moves += 6;  // مراحل البداية = حركات إضافية أكثر
        else if (level <= 20) moves += 3;
        else if (level <= 30) moves += 0;
        else if (level <= 50) moves -= 2;
        else if (level <= 100) moves -= 5;
        else moves -= 8;

        // المراحل الصعبة (كل 10 مراحل) تقلل الحركات
        if (level % 10 === 0 && level > 10) moves -= 3;

        return Math.max(15, Math.min(50, moves)); // بين 15 و 50
    }

    // ========== تحديد نوع المرحلة ==========
    static determineLevelType(level: number): LevelType {
        // مراحل البوس كل 25 مرحلة
        if (level % 25 === 0 && level > 0) return 'BOSS_FIGHT';
        
        // مراحل صعبة كل 10 مراحل
        if (level % 10 === 0 && level > 5) return 'HARD_MODE';

        // المراحل الأولى (1-5): نقاط فقط
        if (level <= 5) return 'SCORE_ATTACK';

        // المراحل 6-15: جمع ألوان
        if (level <= 15) {
            const types: LevelType[] = ['SCORE_ATTACK', 'COLLECT_COLORS', 'COLLECT_COLORS'];
            return types[level % 3];
        }

        // المراحل 16-30: إضافة الجليد
        if (level <= 30) {
            const types: LevelType[] = ['COLLECT_COLORS', 'BREAK_OBSTACLES', 'SCORE_ATTACK', 'BREAK_OBSTACLES'];
            return types[level % 4];
        }

        // المراحل 31-50: إضافة العوائق
        if (level <= 50) {
            const types: LevelType[] = ['BREAK_OBSTACLES', 'BREAK_OBSTACLES', 'COLLECT_COLORS', 'MIXED_ORDERS', 'BREAK_OBSTACLES'];
            return types[level % 5];
        }

        // المراحل 51-75: إضافة المكونات
        if (level <= 75) {
            const types: LevelType[] = ['MIXED_ORDERS', 'BREAK_OBSTACLES', 'MIXED_ORDERS', 'BREAK_OBSTACLES', 'MIXED_ORDERS', 'COLLECT_COLORS'];
            return types[level % 6];
        }

        // المراحل 76+: مختلط وصعب
        const types: LevelType[] = ['MIXED_ORDERS', 'HARD_MODE', 'BOSS_FIGHT', 'COLLECT_COLORS'];
        return types[level % 4];
    }

    // ========== توليد الأهداف ==========
    static generateGoals(level: number, levelType: LevelType, colors: GemType[]): Goal[] {
        const goals: Goal[] = [];
        const scoreTarget = this.calculateScoreTarget(level);

        switch (levelType) {
            case 'SCORE_ATTACK':
                goals.push({ type: GoalType.SCORE, target: scoreTarget });
                break;

            case 'COLLECT_COLORS': {
                const color = colors[level % colors.length];
                goals.push({ type: GoalType.COLLECT, target: 20 + Math.floor(level / 2), targetItem: color });
                if (level > 10) {
                    goals.push({ type: GoalType.SCORE, target: Math.floor(scoreTarget * 0.5) });
                }
                break;
            }

            case 'BREAK_OBSTACLES': {
                goals.push({ type: GoalType.DESTROY, target: 10 + Math.floor(level / 5), targetItem: ObstacleType.BOX });
                if (level > 20) {
                     goals.push({ type: GoalType.SCORE, target: Math.floor(scoreTarget * 0.5) });
                }
                break;
            }

            case 'MIXED_ORDERS': {
                goals.push({ type: GoalType.COLLECT, target: 15, targetItem: colors[0] });
                if (level > 30) goals.push({ type: GoalType.DESTROY, target: 5, targetItem: ObstacleType.ICE });
                goals.push({ type: GoalType.SCORE, target: Math.floor(scoreTarget * 0.6) });
                break;
            }

            case 'BOSS_FIGHT':
                goals.push({ type: GoalType.DEFEAT_BOSS, target: 1 });
                break;

            default:
                goals.push({ type: GoalType.SCORE, target: scoreTarget });
        }
        return goals;
    }

    // ========== تحديد الألوان النشطة ==========
    static getActiveColors(level: number): GemType[] {
        const baseColors = [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW];
        if (level > 5) baseColors.push(GemType.PURPLE);
        if (level > 20) baseColors.push(GemType.ORANGE);
        return baseColors;
    }

    // ========== تحديد العوائق المسموحة ==========
    static getAllowedObstacles(level: number, levelType: LevelType): ObstacleType[] {
        const obstacles: ObstacleType[] = [];
        if (level > 15) obstacles.push(ObstacleType.BOX);
        if (level > 30) obstacles.push(ObstacleType.ICE);
        return obstacles;
    }

    // ========== كثافة العوائق ==========
    static calculateObstacleDensity(level: number, levelType: LevelType): number {
        if (levelType === 'BOSS_FIGHT') return 0.1;
        // من المستوى 1 إلى 20 تقريباً بدون عوائق مزعجة
        if (level <= 20) return 0.08;
        return Math.min(0.4, 0.08 + (level * 0.005));
    }

    // ========== تخطيط اللوحة ==========
    static determineLayout(level: number, levelType: LevelType): 'CLASSIC' | 'CORNERS_BLOCKED' | 'CENTER_BLOCKED' | 'CHECKERBOARD' {
        if (levelType === 'BOSS_FIGHT') return 'CLASSIC';
        const layouts = ['CLASSIC', 'CORNERS_BLOCKED', 'CENTER_BLOCKED', 'CHECKERBOARD'] as const;
        return layouts[level % layouts.length];
    }
    static calculateDifficulty(level: number, levelType: LevelType): number {
        // جعل الصعوبة من 1 إلى 20 منخفضة، ثم تصعد تدريجياً بعد ذلك
        let difficulty = level <= 20
            ? 1 + (level * 0.03)   // أبطأ ارتفاع للصعوبة في البدايات
            : 1 + (level * 0.05);
        
        if (levelType === 'HARD_MODE') difficulty *= 1.3;
        if (levelType === 'BOSS_FIGHT') difficulty *= 1.5;
        
        return Math.min(5, difficulty);
    }

    // ========== إنشاء المرحلة الرئيسية ==========
    static generateLevel(level: number): LevelConfig {
        // --- مرحلة البوس الخاصة ---
        if (level === BOSS_LEVEL_ID) {
            return {
                id: BOSS_LEVEL_ID,
                moves: 50,
                goals: [{ type: GoalType.DEFEAT_BOSS, target: 1 }],
                colors: [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW, GemType.PURPLE],
                difficulty: 5,
                obstacleDensity: 0.1,
                allowedObstacles: [ObstacleType.BOX, ObstacleType.ICE], // Fixed obsolete obstacles
                layout: 'CLASSIC',
                isBossLevel: true,
                bossHp: BOSS_STATS.BOSS_MAX_HP,
                bossImageUrl: BOSS_IMAGE_URL
            };
        }

        // --- المراحل الثابتة (1-10) ---
        if (FIXED_LEVELS[level]) {
            const fixed = FIXED_LEVELS[level];
            return {
                id: level,
                moves: fixed.moves || 30,
                goals: fixed.goals || [],
                colors: fixed.colors || [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW],
                difficulty: 1, // Start simple
                obstacleDensity: fixed.obstacleDensity || 0.1,
                allowedObstacles: fixed.allowedObstacles || [],
                layout: fixed.layout || 'CLASSIC',
                isBossLevel: false
            };
        }

        const levelType = this.determineLevelType(level);
        const colors = this.getActiveColors(level);
        const moves = this.calculateMoves(level, levelType);
        const goals = this.generateGoals(level, levelType, colors);
        const allowedObstacles = this.getAllowedObstacles(level, levelType);
        const obstacleDensity = this.calculateObstacleDensity(level, levelType);
        const layout = this.determineLayout(level, levelType);
        const difficulty = this.calculateDifficulty(level, levelType);

        // مراحل البوس الصغيرة (كل 25 مرحلة)
        const isBossLevel = levelType === 'BOSS_FIGHT';
        const bossHp = isBossLevel ? Math.floor(50000 + (level * 2000)) : undefined;

        return {
            id: level,
            moves,
            goals,
            colors,
            difficulty,
            obstacleDensity,
            allowedObstacles,
            layout,
            isBossLevel,
            bossHp,
            bossImageUrl: isBossLevel ? BOSS_IMAGE_URL : undefined
        };
    }

    // ========== الحصول على إعدادات المرحلة ==========
    static getLevelConfig(id: number): LevelConfig {
        return this.generateLevel(id);
    }

    // ========== إنشاء قائمة المراحل للخريطة ==========
    static getMapLevels(count: number = 200): LevelConfig[] {
        const levels: LevelConfig[] = [];
        for (let i = 1; i <= count; i++) {
            levels.push(this.generateLevel(i));
        }
        return levels;
    }

    // ========== الحصول على معلومات الفصل ==========
    static getChapterInfo(level: number): Chapter | undefined {
        return CHAPTERS.find(ch => level >= ch.startLevel && level <= ch.endLevel);
    }

    // ========== التحقق من مرحلة صعبة ==========
    static isHardLevel(level: number): boolean {
        return level % 10 === 0 && level > 5;
    }

    // ========== التحقق من مرحلة بوس ==========
    static isBossLevel(level: number): boolean {
        return level % 25 === 0 && level > 0;
    }

    // ========== حساب النجوم المحتملة ==========
    static calculateStars(score: number, targetScore: number, movesLeft: number, totalMoves: number): number {
        const scoreRatio = score / targetScore;
        const movesRatio = movesLeft / totalMoves;

        if (scoreRatio >= 1.5 && movesRatio >= 0.3) return 3;
        if (scoreRatio >= 1.2 && movesRatio >= 0.15) return 2;
        if (scoreRatio >= 1.0) return 1;
        return 0;
    }
}
