
import React from 'react';
import { GemType, PowerUpType, ObstacleType, UserProgress, PowerUpType as PowerUp, UltimateType } from './types';
import { StageManager } from './utils/stageManager';

export const GRID_ROWS = 8;
export const GRID_COLS = 8;

// Boss Fight Constants
export const BOSS_STATS = {
    BOSS_MAX_HP: 500000,
    BOSS_ATTEMPTS_PER_DAY: 2,
    BOSS_REFRESH_HOURS: 24,
    BOSS_REWARDS: {
        XP: 150,
        GOLD: 2000,
        GEMS: 100,
        BOOSTERS: {
            BOMB: 5,
            ELECTRIC: 5,
            COLOR_DRAIN: 5
        }
    }
};

export const ULTIMATE_CHARGE_RATES = {
    MATCH_3: 3,    // 3% for match-3
    MATCH_4: 4,    // 4% for match-4
    MATCH_5: 5,    // 5% for match-5
    BOOSTER_USE: 6, // 6% for using boosters
    COMBO: 4       // 4% per combo
};

export const DAMAGE_VALUES = {
    MATCH_3: 300,
    MATCH_4: 400,
    MATCH_5: 500,
    COMBO: 500,
    BOOSTER: 800,
    ULTIMATE: 3500
};

export const BOSS_LEVEL_ID = 9999;
export const BOSS_IMAGE_URL = 'https://i.postimg.cc/B6LJ5d2r/Lucid-Origin-Create-a-premium-2D-Boss-character-for-a-Match3-g-0.jpg';

export const XP_TO_LEVEL_UP = (currentLevel: number) => 100 + (currentLevel * 25);

export const MAX_LIVES = 5;
export const LIFE_REGEN_MS = 30 * 60 * 1000; // 30 Minutes

// Initialize default inventory with all power-up types set to 0
const defaultInventory: Record<PowerUp, number> = {
    [PowerUp.BOMB]: 0,
    [PowerUp.ELECTRIC]: 0,
    [PowerUp.COLOR_DRAIN]: 0,
    [PowerUp.SHUFFLE]: 0,
    [PowerUp.HAMMER]: 0
};

export const DEFAULT_USER: UserProgress = {
    user_id: '',
    username: 'Player',
    level: 1,
    xp: 0,
    coins: 0,
    gems: 0,
    lives: MAX_LIVES,
    maxLives: MAX_LIVES,
    lastLifeRegen: Date.now(),
    infiniteHearts: false,
    subscriptionActive: false,
    subscriptionExpiresAt: 0,
    lastDailySubscriptionReward: 0,
    lastFreeLuckySpin: 0,
    lastBossFight: 0,
    maxMapLevel: 1,
    stars: 0,
    levelStars: {},
    completedLevels: [],
    inventory: defaultInventory,
    ultimateCharge: 0,
    unlockedUltimates: [],
    selectedUltimate: UltimateType.MISSILE,
    bpLevel: 1,
    bpXp: 0,
    isPremiumPass: false,
    bpClaimedFree: [],
    bpClaimedPremium: [],
    bpMissions: [],
    bpLastReset: Date.now(),
    bossState: {
        isActive: false,
        startTime: 0,
        endTime: 0,
        currentHp: 0,
        maxHp: 0,
        attemptsToday: 0,
        lastAttemptDate: 0
    },
};

export const COIN_URL = 'https://i.postimg.cc/qRfZ7MtB/coin.jpg';
export const GEM_URL = 'https://i.postimg.cc/vH82TKmL/gem-currency.jpg';

// The sprite sheet URL (Used for ORANGE fallback)
const GEM_SPRITE_URL = 'https://i.postimg.cc/vZwYJHK7/Flux-Dev-Generate-a-set-of-6-glossy-candylike-match3-tiles-eac-3-(1).jpg';

export const GEM_STYLES: Record<GemType, React.CSSProperties> = {
    [GemType.RED]: {
        backgroundImage: `url('https://i.postimg.cc/MX2VYzTk/red.jpg')`,
        backgroundSize: '100% 100%',
        borderRadius: '20%',
        boxShadow: 'inset -2px -2px 6px rgba(0,0,0,0.3), 2px 2px 5px rgba(0,0,0,0.2)',
        border: '1px solid #991b1b'
    },
    [GemType.BLUE]: {
        backgroundImage: `url('https://i.postimg.cc/QxW4DtZK/blue.jpg')`,
        backgroundSize: '100% 100%',
        borderRadius: '50%',
        boxShadow: 'inset -2px -2px 6px rgba(0,0,0,0.3), 2px 2px 5px rgba(0,0,0,0.2)',
        border: '1px solid #1e40af'
    },
    [GemType.GREEN]: {
        backgroundImage: `url('https://i.postimg.cc/hjjs541N/green.jpg')`,
        backgroundSize: '100% 100%',
        borderRadius: '15%',
        boxShadow: 'inset -2px -2px 6px rgba(0,0,0,0.3), 2px 2px 5px rgba(0,0,0,0.2)',
        border: '1px solid #166534'
    },
    [GemType.YELLOW]: {
        backgroundImage: `url('https://i.postimg.cc/MGzd1mMH/gold.jpg')`,
        backgroundSize: '100% 100%',
        borderRadius: '15%',
        boxShadow: 'inset -2px -2px 6px rgba(0,0,0,0.3)',
        border: '1px solid #ca8a04'
    },
    [GemType.PURPLE]: {
        backgroundImage: `url('https://i.postimg.cc/W3bYcwTW/purple.jpg')`,
        backgroundSize: '100% 100%',
        borderRadius: '20%',
        boxShadow: 'inset -2px -2px 6px rgba(0,0,0,0.3), 2px 2px 5px rgba(0,0,0,0.2)',
        border: '1px solid #6b21a8'
    },
    [GemType.ORANGE]: {
        background: 'radial-gradient(circle at 30% 30%, #fdba74, #ea580c)',
        borderRadius: '25%',
        boxShadow: 'inset -2px -2px 6px rgba(0,0,0,0.3), 2px 2px 5px rgba(0,0,0,0.2)',
        border: '1px solid #9a3412'
    },
    [GemType.BOMB]: {
        background: 'radial-gradient(circle at 30% 30%, #ef4444, #dc2626)',
        borderRadius: '25%',
        boxShadow: 'inset -2px -2px 6px rgba(0,0,0,0.3), 2px 2px 5px rgba(0,0,0,0.2)',
        border: '2px solid #991b1b'
    },
    [GemType.EMPTY]: { backgroundColor: 'transparent', boxShadow: 'none', border: 'none' },
};

export const OBSTACLE_STYLES: Record<ObstacleType, React.CSSProperties> = {
    [ObstacleType.NONE]: {},
    [ObstacleType.ICE]: {
        backgroundColor: 'rgba(200, 230, 255, 0.6)',
        border: '2px solid white',
        borderRadius: '8px',
        boxShadow: '0 0 10px rgba(255,255,255,0.5)'
    },
    [ObstacleType.BOX]: {
        backgroundImage: `url('https://i.postimg.cc/hGJtsJtp/box-obstacle.jpg')`,
        backgroundSize: '100% 100%',
        borderRadius: '4px',
        border: '2px solid #3E2723'
    }
};

export const LEVELS = StageManager.getMapLevels(200);

export const POWERUP_IMAGES: Record<PowerUpType, string> = {
    [PowerUpType.BOMB]: 'https://i.postimg.cc/BnkZgy7J/power-ups-bomb.jpg',
    [PowerUpType.ELECTRIC]: 'https://i.postimg.cc/xj507qF9/electric-power-up.jpg',
    [PowerUpType.COLOR_DRAIN]: 'https://i.postimg.cc/prLtxYc7/colors.jpg',
    [PowerUpType.SHUFFLE]: 'https://i.postimg.cc/zfRfCY4K/shuffle.jpg',
    [PowerUpType.HAMMER]: 'https://i.postimg.cc/Prrr6wB1/hammer.jpg'
};

export const QUESTS_DATA = [];

export const WHEEL_REWARDS = [
    { id: 0, type: 'COINS', amount: 50, label: '50 Gold', color: '#fbbf24', weight: 20, img: COIN_URL },
    { id: 1, type: PowerUpType.BOMB, amount: 1, label: 'Bomb', color: '#ef4444', weight: 15, img: POWERUP_IMAGES[PowerUpType.BOMB] },
    { id: 2, type: 'COINS', amount: 100, label: '100 Gold', color: '#f59e0b', weight: 15, img: COIN_URL },
    { id: 3, type: PowerUpType.ELECTRIC, amount: 1, label: 'Electric', color: '#3b82f6', weight: 15, img: POWERUP_IMAGES[PowerUpType.ELECTRIC] },
    { id: 4, type: 'COINS', amount: 200, label: '200 Gold', color: '#d97706', weight: 10, img: COIN_URL },
    { id: 5, type: PowerUpType.COLOR_DRAIN, amount: 1, label: 'Color Bomb', color: '#8b5cf6', weight: 10, img: POWERUP_IMAGES[PowerUpType.COLOR_DRAIN] },
    { id: 6, type: 'GEMS', amount: 100, label: '100 Gems', color: '#ec4899', weight: 10, img: GEM_URL },
    { id: 7, type: PowerUpType.COLOR_DRAIN, amount: 3, label: '3x Color Bomb', color: '#7c3aed', weight: 5, img: POWERUP_IMAGES[PowerUpType.COLOR_DRAIN] } // Rare
];

// --- BATTLE PASS REWARD SYSTEM ---
export const BP_MAX_LEVEL = 100;
export const BP_XP_PER_LEVEL = 500; // Adjusted for smoother progression

// Seeded Random Number Generator
class SeededRNG {
    private seed: number;
    constructor(seed: number) { this.seed = seed; }
    // Mulberry32
    next() {
        let t = this.seed += 0x6D2B79F5;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    range(min: number, max: number) { return Math.floor(this.next() * (max - min + 1)) + min; }
}

export interface BPReward {
    type: 'COINS' | 'GEMS' | PowerUpType;
    amount: number;
    label: string;
    img: string;
    isMilestone?: boolean;
}

export const getBattlePassReward = (level: number, userId: string = 'guest'): { free: BPReward, premium: BPReward } => {
    // Generate a unique seed for this level/user combo
    // We sum char codes of userId to get a base number, then mix with level
    const userSeed = userId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const rng = new SeededRNG(userSeed + (level * 997));

    const isMilestone = level % 10 === 0;

    // --- MILESTONE REWARDS (Fixed) ---
    if (isMilestone) {
        let freeReward: BPReward;
        let premiumReward: BPReward;

        switch (level) {
            case 10:
                freeReward = { type: 'COINS', amount: 1000, label: '1000 Coins', img: COIN_URL };
                premiumReward = { type: PowerUpType.BOMB, amount: 3, label: '3 Bombs', img: POWERUP_IMAGES[PowerUpType.BOMB] };
                break;
            case 20:
                freeReward = { type: PowerUpType.BOMB, amount: 6, label: '6 Bombs', img: POWERUP_IMAGES[PowerUpType.BOMB] };
                premiumReward = { type: 'GEMS', amount: 50, label: '50 Gems', img: GEM_URL };
                break;
            case 30:
                freeReward = { type: PowerUpType.COLOR_DRAIN, amount: 6, label: '6 Color Bombs', img: POWERUP_IMAGES[PowerUpType.COLOR_DRAIN] };
                premiumReward = { type: PowerUpType.ELECTRIC, amount: 5, label: '5 Electric', img: POWERUP_IMAGES[PowerUpType.ELECTRIC] };
                break;
            case 40:
                freeReward = { type: PowerUpType.ELECTRIC, amount: 10, label: '10 Electric', img: POWERUP_IMAGES[PowerUpType.ELECTRIC] };
                premiumReward = { type: 'COINS', amount: 5000, label: '5000 Coins', img: COIN_URL };
                break;
            case 50:
                freeReward = { type: 'COINS', amount: 2000, label: '2000 Coins', img: COIN_URL }; // + 10 Gems logic handled in App or simplified here
                premiumReward = { type: PowerUpType.COLOR_DRAIN, amount: 10, label: '10 Color Bombs', img: POWERUP_IMAGES[PowerUpType.COLOR_DRAIN] };
                break;
            case 60:
                freeReward = { type: PowerUpType.BOMB, amount: 12, label: '12 Bombs', img: POWERUP_IMAGES[PowerUpType.BOMB] };
                premiumReward = { type: 'GEMS', amount: 100, label: '100 Gems', img: GEM_URL };
                break;
            case 70:
                freeReward = { type: PowerUpType.COLOR_DRAIN, amount: 12, label: '12 Color Bombs', img: POWERUP_IMAGES[PowerUpType.COLOR_DRAIN] };
                premiumReward = { type: PowerUpType.ELECTRIC, amount: 15, label: '15 Electric', img: POWERUP_IMAGES[PowerUpType.ELECTRIC] };
                break;
            case 80:
                freeReward = { type: PowerUpType.ELECTRIC, amount: 20, label: '20 Electric', img: POWERUP_IMAGES[PowerUpType.ELECTRIC] };
                premiumReward = { type: 'COINS', amount: 10000, label: '10k Coins', img: COIN_URL };
                break;
            case 90:
                freeReward = { type: 'GEMS', amount: 20, label: '20 Gems', img: GEM_URL };
                premiumReward = { type: PowerUpType.BOMB, amount: 20, label: '20 Bombs', img: POWERUP_IMAGES[PowerUpType.BOMB] };
                break;
            case 100:
                freeReward = { type: 'GEMS', amount: 50, label: '50 Gems', img: GEM_URL };
                premiumReward = { type: PowerUpType.COLOR_DRAIN, amount: 25, label: '25 Color Bombs', img: POWERUP_IMAGES[PowerUpType.COLOR_DRAIN] };
                break;
            default:
                freeReward = { type: 'COINS', amount: 500, label: '500 Coins', img: COIN_URL };
                premiumReward = { type: 'GEMS', amount: 20, label: '20 Gems', img: GEM_URL };
        }
        return { free: { ...freeReward, isMilestone: true }, premium: { ...premiumReward, isMilestone: true } };
    }

    // --- STANDARD REWARDS (Randomized) ---
    // Free Track: Mostly Coins, small Boosters
    // Premium Track: Better Coins, Gems, Boosters

    const roll = rng.next();
    let freeReward: BPReward;
    if (roll < 0.6) { // 60% Coins
        const amt = rng.range(20, 100);
        freeReward = { type: 'COINS', amount: amt, label: `${amt} Coins`, img: COIN_URL };
    } else if (roll < 0.9) { // 30% Booster
        const types = [PowerUpType.BOMB, PowerUpType.ELECTRIC]; // No color bomb in free std
        const type = types[rng.range(0, 1)];
        freeReward = { type, amount: 1, label: '1 Booster', img: POWERUP_IMAGES[type] };
    } else { // 10% Gems
        const amt = rng.range(2, 5);
        freeReward = { type: 'GEMS', amount: amt, label: `${amt} Gems`, img: GEM_URL };
    }

    const rollPrem = rng.next(); // New roll for premium
    let premiumReward: BPReward;
    if (rollPrem < 0.4) { // 40% Coins (High)
        const amt = rng.range(200, 1000);
        premiumReward = { type: 'COINS', amount: amt, label: `${amt} Coins`, img: COIN_URL };
    } else if (rollPrem < 0.8) { // 40% Booster (Any)
        const types = [PowerUpType.BOMB, PowerUpType.ELECTRIC, PowerUpType.COLOR_DRAIN];
        const type = types[rng.range(0, 2)];
        const amt = rng.range(1, 2);
        premiumReward = { type, amount: amt, label: `${amt} ${type === PowerUpType.COLOR_DRAIN ? 'Color Bomb' : 'Booster'}`, img: POWERUP_IMAGES[type] };
    } else { // 20% Gems (High)
        const amt = rng.range(5, 20);
        premiumReward = { type: 'GEMS', amount: amt, label: `${amt} Gems`, img: GEM_URL };
    }

    return { free: freeReward, premium: premiumReward };
};

// --- ULTIMATE ABILITY ---
export const ULTIMATE_CHARGE = {
    MATCH_3: 3,        // 3% for 3-gem match
    MATCH_4: 4,        // 4% for 4-gem match
    MATCH_5: 5,        // 5% for 5+ gem match
    COMBO: 2,          // 2% per combo step
    BOOSTER_USE: 7,    // 7% for using/creating boosters
    MAX: 100
};

export const ULTIMATE_ICONS = {
    MISSILE: 'https://i.postimg.cc/cHLtfZsD/rocket.jpg',
    MACHINE_GUN: 'https://i.postimg.cc/y6FC0Rb3/machinegun.jpg',
    LASER: 'https://i.postimg.cc/nVT08cjV/laser.jpg',
    ORB: 'https://i.postimg.cc/c1DM99jk/orb.jpg',
    ROCKET: 'https://i.postimg.cc/cHLtfZsD/rocket.jpg'
};

// --- BOSS FIGHT ---
export const BOSS_DURATION_MS = 48 * 60 * 60 * 1000; // 48 Hours
export const BOSS_ATTEMPTS_PER_DAY = 2;