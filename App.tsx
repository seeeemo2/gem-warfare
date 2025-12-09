import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ViewState, UserProgress, PowerUpType, BPMission, GoalType, GemType, BOSS_LEVEL_ID, BossState, UltimateType } from './types';
import { MAX_LIVES, LIFE_REGEN_MS, WHEEL_REWARDS, BP_XP_PER_LEVEL, BP_MAX_LEVEL, getBattlePassReward, BOSS_STATS, BOSS_DURATION_MS, BOSS_ATTEMPTS_PER_DAY } from './constants';
import HomeView from './views/HomeView';
import WorldMapView from './views/WorldMapView';
import StageSelectView from './views/StageSelectView';
import { GameView } from './views/GameView';
import QuestView from './views/QuestView';
import EventsView from './views/EventsView';
import ProfileView from './views/ProfileView';
import ShopView from './views/ShopView';
import BattlePassView from './views/BattlePassView';
import SettingsView from './views/SettingsView';
import { StageManager } from './utils/stageManager';
import { audioManager } from './utils/audioManager';
import { supabase } from './utils/supabaseClient';
import { missionEvents } from './utils/missionEvents';
import { createStripeCheckout } from './utils/stripeClient';
import { savePlayer, syncAuthUser, loadGuestData, updatePlayerProgress, applyLevelRewards, saveLeaderboardEntry, submitDailyScore } from './utils/supabaseClient';
import { applyRewards, addCurrency, spendCurrency, canAfford } from './utils/playerStateManager';
import { checkAndEndEvent, checkEventStatus, updateEventStatus, isEventActive, getActiveUserEvent, getBossAttemptsRemaining, useBossAttempt } from './utils/eventManager';
import { Loader } from 'lucide-react';
import TopBar from './components/TopBar';
import IntroAnimation from './components/IntroAnimation';
import LeaderboardModal from './components/LeaderboardModal';
import LevelRushNotification from './components/LevelRushNotification';
import HappyHourBanner from './components/HappyHourBanner';
import LoginRequiredModal from './components/LoginRequiredModal';
import { Quest, QuestTimeFrame } from './types';


const QUEST_STORAGE_KEY = 'starry_quests_v4_fixed';
const QUEST_TIMESTAMPS_KEY = 'starry_quests_timestamps_fixed';

export const DEFAULT_USER: UserProgress = {
    level: 1,
    xp: 0,
    coins: 500,
    gems: 10,
    lives: 5,
    maxLives: 5,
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
    completedBossFights: [],
    lastDailyRewardDate: '',
    inventory: {
        [PowerUpType.BOMB]: 3,
        [PowerUpType.ELECTRIC]: 3,
        [PowerUpType.COLOR_DRAIN]: 1,
        [PowerUpType.SHUFFLE]: 3,
        [PowerUpType.HAMMER]: 3
    },
    ultimateCharge: 0,
    bpLevel: 1,
    bpXp: 0,
    isPremiumPass: false,
    bpClaimedFree: [],
    bpClaimedPremium: [],
    bpMissions: [],
    bpLastReset: 0,
    bossState: {
        isActive: false,
        startTime: 0,
        endTime: 0,
        currentHp: BOSS_STATS.BOSS_MAX_HP,
        maxHp: BOSS_STATS.BOSS_MAX_HP,
        attemptsToday: 0,
        lastAttemptDate: 0
    },
    lastDailyLoginReward: 0,
    dailyLoginStreak: 0,
    dailyLoginDay: 1,
    lastDailyClaimTimestamp: 0,
    currentWeeklyGoldBase: 2000,
    currentWeeklyBoosterBase: 5,
    currentCycleMultiplierGold: 1,
    currentCycleMultiplierBoosters: 1,
    unlockedUltimates: [UltimateType.MISSILE],
    selectedUltimate: UltimateType.MISSILE,
    bossAttempts: BOSS_ATTEMPTS_PER_DAY,
    bossLastResetTimestamp: 0,
    
    // Limited-Time Deals
    lastBoosterSale: 0,
    happyHourStart: 0,
    consecutiveWins: 0,
    levelRushActive: false,
    levelRushExpiry: 0
};

const App: React.FC = () => {
    const [view, setView] = useState<ViewState>(ViewState.HOME);
    const [user, setUser] = useState<UserProgress>(DEFAULT_USER);
    const [selectedLevelId, setSelectedLevelId] = useState<number | null>(null);
    const [showLeaderboard, setShowLeaderboard] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [questInitialTab, setQuestInitialTab] = useState<'REGULAR' | 'BATTLE_PASS'>('REGULAR');
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isGamePaused, setIsGamePaused] = useState(false);
    const [showLoginRequiredModal, setShowLoginRequiredModal] = useState(false);
    const [showIntro, setShowIntro] = useState(true);
    const [showLevelRushToast, setShowLevelRushToast] = useState(false);
    
    // Happy Hour State
    const [isHappyHourActive, setIsHappyHourActive] = useState(false);
    
    // Check Happy Hour Status
    useEffect(() => {
        const checkHappyHour = () => {
            if (!user.happyHourStart) return;
            
            const now = Date.now();
            const endTime = user.happyHourStart + 2 * 60 * 60 * 1000; // 2 Hours duration
            
            if (now < endTime) {
                if (!isHappyHourActive) setIsHappyHourActive(true);
            } else {
                if (isHappyHourActive) setIsHappyHourActive(false);
            }
        };

        checkHappyHour();
        const interval = setInterval(checkHappyHour, 1000);
        return () => clearInterval(interval);
    }, [user.happyHourStart, isHappyHourActive]);

    // Initialize user with safe values to prevent NaN
    const safeUser = {
        ...user,
        xp: user.xp || 0,
        level: user.level || 1,
        bpXp: user.bpXp || 0,
        ultimateCharge: user.ultimateCharge || 0,
        coins: user.coins || 0,
        gems: user.gems || 0,
        lives: user.lives || 5,
        stars: user.stars || 0,
        completedLevels: user.completedLevels || []
    };
    const [isTabVisible, setIsTabVisible] = useState(typeof document === 'undefined' ? true : document.visibilityState === 'visible');

    // --- AUTH FLOW ---
    useEffect(() => {
        audioManager.init();
        const handleVisibility = () => {
            setIsTabVisible(document.visibilityState === 'visible');
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, []);

    useEffect(() => {
        let isMounted = true;
        const safetyTimer = setTimeout(() => { if (isMounted) setIsLoading(false); }, 3000);

        const initSession = async () => {
            try {
                // Check for existing session first
                const { data: { session }, error } = await supabase.auth.getSession();

                if (session?.user) {
                    // Valid session exists, sync user and proceed to game
                    const userData = await syncAuthUser(session.user, DEFAULT_USER);
                    if (isMounted) {
                        setUser(userData);

                        // Chain updates correctly to avoid state overwrites
                        let currentUser = { ...userData };
                        currentUser = checkSubscriptionStatus(currentUser);
                        currentUser = checkBPMissions(currentUser);
                        currentUser = checkBossStatus(currentUser);
                        currentUser = checkLimitedTimeDeals(currentUser);
                        currentUser = updateEventStatus(currentUser);
                        
                        setUser(currentUser);
                        setIsLoading(false);
                    }
                } else {
                    // No valid session - Require Login
                    if (isMounted) {
                        setIsLoading(false);
                        // We do NOT load guest data or create guest users anymore.
                        // The user will be stuck on the login screen (HomeView with no user_id)
                        // which now forces login.
                    }
                }
            } catch (e) {
                console.error('Session init error:', e);
                if (isMounted) setIsLoading(false);
            }
        };

        // Set up global auth listener
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
            console.log('Auth state change:', event, session?.user?.id);

            if (event === 'SIGNED_IN' && session?.user && isMounted) {
                setIsLoading(true);

                try {
                    const userData = await syncAuthUser(session.user, DEFAULT_USER);
                    if (isMounted) {
                        setUser(userData);
                        checkSubscriptionStatus(userData);
                        checkBPMissions(userData);
                        checkBossStatus(userData);
                        const userWithDeals = checkLimitedTimeDeals(userData);
                        setUser(userWithDeals);
                        setIsLoading(false);
                    }
                } catch (error) {
                    console.error('Error syncing user after sign in:', error);
                    if (isMounted) setIsLoading(false);
                }
            } else if (event === 'SIGNED_OUT' && isMounted) {
                // Clear auth session and reset to default (empty) user
                localStorage.removeItem('authSession');
                setUser(DEFAULT_USER);
                setView(ViewState.HOME);
                setIsLoading(false);
            }
        });

        initSession();

        return () => {
            isMounted = false;
            clearTimeout(safetyTimer);
            subscription.unsubscribe();
        };
    }, []);

    const checkSubscriptionStatus = (userData: UserProgress): UserProgress => {
        const now = Date.now();
        let updatedUser = { ...userData };
        let changed = false;
        if (updatedUser.subscriptionActive && now > updatedUser.subscriptionExpiresAt) {
            updatedUser.subscriptionActive = false;
            updatedUser.infiniteHearts = false;
            changed = true;
        } else if (updatedUser.subscriptionActive) {
            updatedUser.infiniteHearts = true;
        }
        
        if (changed) savePlayer(updatedUser);
        return updatedUser;
    }

    // --- BOSS LOGIC ---
    const checkBossStatus = (u: UserProgress): UserProgress => {
        const now = Date.now();
        const localDate = new Date(now);
        const day = localDate.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
        const oneDayMs = 24 * 60 * 60 * 1000;

        let next = { ...u };
        let changed = false;

        // BOSS EVENT SCHEDULE:
        // Available for 48 hours starting Monday 00:00 to Tuesday 23:59:59.
        const isBossWindow = day === 1 || day === 2; // Monday or Tuesday

        if (isBossWindow) {
            // Calculate Start Time (Monday 00:00)
            const mondayStart = new Date(now);
            const daysToMonday = (day === 1) ? 0 : 1;
            mondayStart.setDate(mondayStart.getDate() - daysToMonday);
            mondayStart.setHours(0, 0, 0, 0);

            const endTime = new Date(mondayStart);
            endTime.setHours(48, 0, 0, 0); // 48 hours later

            if (!next.bossState.isActive) {
                // Initialize Boss Event
                next.bossState = {
                    isActive: true,
                    startTime: mondayStart.getTime(),
                    endTime: endTime.getTime(),
                    currentHp: next.bossState.currentHp > 0 ? next.bossState.currentHp : BOSS_STATS.BOSS_MAX_HP,
                    maxHp: BOSS_STATS.BOSS_MAX_HP,
                    attemptsToday: 0,
                    lastAttemptDate: now
                };
                changed = true;
            } else {
                // Reset daily attempts if new day
                const todayStart = new Date();
                todayStart.setHours(0, 0, 0, 0);
                const lastAttemptDay = new Date(next.bossState.lastAttemptDate);
                lastAttemptDay.setHours(0, 0, 0, 0);

                if (todayStart.getTime() > lastAttemptDay.getTime()) {
                    next.bossState.attemptsToday = 0;
                    next.bossState.lastAttemptDate = now;
                    next.bossAttempts = BOSS_ATTEMPTS_PER_DAY; // Restore attempts
                    changed = true;
                }
            }
        } else {
            // Outside Window - Lock Event
            if (next.bossState.isActive) {
                next.bossState.isActive = false;
                changed = true;
            }
        }

        // General daily reset check (failsafe)
        const lastReset = next.bossLastResetTimestamp || 0;
        if (!lastReset || now - lastReset >= oneDayMs) {
            next.bossAttempts = BOSS_ATTEMPTS_PER_DAY;
            next.bossLastResetTimestamp = now;
            changed = true;
        }

        if (changed) savePlayer(next);
        return next;
    };

    // --- LIMITED TIME DEALS ---
    const checkLimitedTimeDeals = (userData: UserProgress): UserProgress => {
        const now = Date.now();
        let updated = { ...userData };
        let changed = false;

        // 1. Happy Hour (Daily Reset)
        const lastHappyHour = updated.happyHourStart || 0;
        const lastHappyHourDate = new Date(lastHappyHour);
        const today = new Date(now);
        
        const isSameDayHappy = lastHappyHourDate.getDate() === today.getDate() &&
                               lastHappyHourDate.getMonth() === today.getMonth() &&
                               lastHappyHourDate.getFullYear() === today.getFullYear();

        if (!updated.happyHourStart || !isSameDayHappy) {
            updated.happyHourStart = now; // Starts NOW (on login)
            changed = true;
        }

        // 2. Booster Sale (Daily Reset - One Time per day)
        const lastSale = updated.lastBoosterSale || 0;
        const lastSaleDate = new Date(lastSale);
        
        const isSameDaySale = lastSaleDate.getDate() === today.getDate() &&
                              lastSaleDate.getMonth() === today.getMonth() &&
                              lastSaleDate.getFullYear() === today.getFullYear();

        if (!updated.lastBoosterSale || !isSameDaySale) {
             updated.lastBoosterSale = now;
             changed = true;
        }

        // 3. Level Rush Expiry Check
        if (updated.levelRushActive && updated.levelRushExpiry && now > updated.levelRushExpiry) {
            updated.levelRushActive = false;
            updated.consecutiveWins = 0; // Reset streak on expiry
            changed = true;
        }
        
        return changed ? updated : userData;
    };

    const generateBPMissions = (): BPMission[] => {
        const missions: BPMission[] = [];

        // Extensive list of 40+ templates to ensure diversity
        const templates = [
            // SCORING
            { desc: "Score 5,000 Points", type: GoalType.SCORE, target: 5000 },
            { desc: "Score 10,000 Points", type: GoalType.SCORE, target: 10000 },
            { desc: "Score 25,000 Points", type: GoalType.SCORE, target: 25000 },
            { desc: "Score 50,000 Points", type: GoalType.SCORE, target: 50000 },

            // GEM COLLECTION (Colors)
            { desc: "Match 50 Red Gems", type: GoalType.COLLECT, item: GemType.RED, target: 50 },
            { desc: "Match 100 Red Gems", type: GoalType.COLLECT, item: GemType.RED, target: 100 },
            { desc: "Match 50 Blue Gems", type: GoalType.COLLECT, item: GemType.BLUE, target: 50 },
            { desc: "Match 100 Blue Gems", type: GoalType.COLLECT, item: GemType.BLUE, target: 100 },
            { desc: "Match 50 Green Gems", type: GoalType.COLLECT, item: GemType.GREEN, target: 50 },
            { desc: "Match 100 Green Gems", type: GoalType.COLLECT, item: GemType.GREEN, target: 100 },
            { desc: "Match 50 Yellow Gems", type: GoalType.COLLECT, item: GemType.YELLOW, target: 50 },
            { desc: "Match 100 Yellow Gems", type: GoalType.COLLECT, item: GemType.YELLOW, target: 100 },
            { desc: "Match 50 Purple Gems", type: GoalType.COLLECT, item: GemType.PURPLE, target: 50 },
            { desc: "Match 100 Purple Gems", type: GoalType.COLLECT, item: GemType.PURPLE, target: 100 },
            { desc: "Match 50 Orange Gems", type: GoalType.COLLECT, item: GemType.ORANGE, target: 50 },
            { desc: "Match 100 Orange Gems", type: GoalType.COLLECT, item: GemType.ORANGE, target: 100 },

            // TOTAL MATCHES
            { desc: "Make 200 Matches", type: GoalType.MATCH_TOTAL, target: 200 },
            { desc: "Make 500 Matches", type: GoalType.MATCH_TOTAL, target: 500 },
            
            // WINNING LEVELS
            { desc: "Win 1 Level", type: GoalType.WIN_LEVEL, target: 1 },
            { desc: "Win 3 Levels", type: GoalType.WIN_LEVEL, target: 3 },
            { desc: "Win 5 Levels", type: GoalType.WIN_LEVEL, target: 5 },

            // CREATE BOOSTERS
            { desc: "Create 3 Bombs", type: GoalType.CREATE_BOOSTER, item: PowerUpType.BOMB, target: 3 },
            { desc: "Create 5 Bombs", type: GoalType.CREATE_BOOSTER, item: PowerUpType.BOMB, target: 5 },
            { desc: "Create 2 Electric Gems", type: GoalType.CREATE_BOOSTER, item: PowerUpType.ELECTRIC, target: 2 },
            { desc: "Create 3 Electric Gems", type: GoalType.CREATE_BOOSTER, item: PowerUpType.ELECTRIC, target: 3 },
            { desc: "Create 1 Color Bomb", type: GoalType.CREATE_BOOSTER, item: PowerUpType.COLOR_DRAIN, target: 1 },
            { desc: "Create 2 Color Bombs", type: GoalType.CREATE_BOOSTER, item: PowerUpType.COLOR_DRAIN, target: 2 },

            // USE BOOSTERS
            { desc: "Use 2 Bombs", type: GoalType.USE_BOOSTER, item: PowerUpType.BOMB, target: 2 },
            { desc: "Use 5 Bombs", type: GoalType.USE_BOOSTER, item: PowerUpType.BOMB, target: 5 },
            { desc: "Use 2 Electric Gems", type: GoalType.USE_BOOSTER, item: PowerUpType.ELECTRIC, target: 2 },
            { desc: "Use 4 Electric Gems", type: GoalType.USE_BOOSTER, item: PowerUpType.ELECTRIC, target: 4 },
            { desc: "Use 1 Color Bomb", type: GoalType.USE_BOOSTER, item: PowerUpType.COLOR_DRAIN, target: 1 },
            { desc: "Use 3 Color Bombs", type: GoalType.USE_BOOSTER, item: PowerUpType.COLOR_DRAIN, target: 3 },
            { desc: "Use 1 Hammer", type: GoalType.USE_BOOSTER, item: PowerUpType.HAMMER, target: 1 },
            { desc: "Use 1 Shuffle", type: GoalType.USE_BOOSTER, item: PowerUpType.SHUFFLE, target: 1 },

            // BOSS FIGHT (If active)
            { desc: "Play Boss Fight 1 Time", type: GoalType.DEFEAT_BOSS, target: 1 },
        ];

        // Shuffle and pick 30 unique missions
        const shuffled = [...templates].sort(() => 0.5 - Math.random());
        const selected = shuffled.slice(0, 30);

        selected.forEach((t, i) => {
             missions.push({
                id: `daily-${Date.now()}-${i}-${Math.random().toString(36).substr(2, 9)}`,
                description: t.desc,
                type: t.type,
                target: t.target,
                current: 0,
                xpReward: 100 + (i * 5), // Slight variation in XP
                coinReward: 100 + (Math.floor(Math.random() * 5) * 10),
                gemReward: Math.random() > 0.7 ? 5 : 0, // Chance for gems
                claimed: false,
                targetItem: t.item,
                timeFrame: QuestTimeFrame.DAILY
            });
        });

        return missions;
    };

const checkBPMissions = (u: UserProgress): UserProgress => {
    const now = Date.now();
    const lastReset = u.bpLastReset || 0;
    const lastDailyReset = u.lastDailyClaimTimestamp || 0;
    
    let next = { ...u };
    let changed = false;

    // 1. Initial
    if (!next.bpMissions || next.bpMissions.length === 0) {
        console.log('[BP] Initializing Missions...');
        next.bpMissions = generateBPMissions();
        next.bpLastReset = now;
        next.lastDailyClaimTimestamp = now;
        changed = true;
    }
    // 2. Daily Reset
    else if (now - lastDailyReset >= 86400000) {
        console.log('[BP] Daily Reset...');
        next.bpMissions = generateBPMissions();
        next.bpLastReset = now;
        next.lastDailyClaimTimestamp = now;
        changed = true;
    }
    // 3. Integrity Check (Force 30 Daily)
    else {
        const dailyCount = next.bpMissions.filter(m => m.timeFrame === QuestTimeFrame.DAILY).length;
        if (dailyCount < 30) {
            console.log(`[BP] Expanding Daily Missions from ${dailyCount} to 30...`);
            // Note: generateBPMissions returns 3 daily + 3 weekly. 
            // If we want 30, we should adjust generateBPMissions, but for now let's just re-generate to ensure we have SOME missions.
            const newMissions = generateBPMissions();
            // Merge or replace? Replacing is safer to ensure valid structure.
            next.bpMissions = newMissions; 
            changed = true;
        }
    }

    if (changed) savePlayer(next);
    return next;
}

const updateUser = (fn: (prev: UserProgress) => UserProgress) => {
    setUser(prev => {
        const updated = fn(prev);
        savePlayer(updated);
        return updated;
    });
}

const updateUserProgress = (fn: (prev: UserProgress) => UserProgress) => {
    setUser(prev => {
        const updated = fn(prev);
        savePlayer(updated);
        return updated;
    });
}

const addBpXp = (amount: number) => {
    updateUser(prev => {
        let newXp = prev.bpXp + amount;
        let newLevel = prev.bpLevel;
        // Level up logic
        while (newXp >= BP_XP_PER_LEVEL && newLevel < BP_MAX_LEVEL) {
            newXp -= BP_XP_PER_LEVEL;
            newLevel++;
        }
        if (newLevel >= BP_MAX_LEVEL) {
            newLevel = BP_MAX_LEVEL;
            newXp = BP_XP_PER_LEVEL;
        }
        return { ...prev, bpXp: newXp, bpLevel: newLevel };
    });
}

const handleClaimBPMission = (id: string) => {
    const mission = user.bpMissions.find(m => m.id === id);
    if (mission && !mission.claimed && mission.current >= mission.target) {
        audioManager.playSFX('match_big');
        addBpXp(mission.xpReward);
        updateUser(prev => {
            const updated = addCurrency(prev, { coins: mission.coinReward, gems: mission.gemReward });
            return {
                ...updated,
                bpMissions: prev.bpMissions.map(m => m.id === id ? { ...m, claimed: true } : m)
            };
        });
    }
}

const handleBossFightEvent = () => {
    // Check attempts
    const attemptsLeft = getBossAttemptsRemaining(user);
    if (attemptsLeft <= 0) return;

    // Consume attempt
    updateUser(prev => useBossAttempt(prev));

    setSelectedLevelId('boss-fight-event');
    handleChangeView(ViewState.GAME);
};

const handleClaimBPReward = (level: number, track: 'free' | 'premium') => {
    const rewards = getBattlePassReward(level, user.user_id || 'guest');
    const reward = rewards[track];

    // Validation
    if (user.bpLevel < level) return;
    if (track === 'premium' && !user.isPremiumPass) return;

    const isClaimed = track === 'free'
        ? user.bpClaimedFree.includes(level)
        : user.bpClaimedPremium.includes(level);

    if (isClaimed) return;

    audioManager.playSFX('match_big');

    updateUser(prev => {
        let next = { ...prev };

        // Grant Reward
        if (reward.type === 'COINS') {
            next = addCurrency(next, { coins: reward.amount });
        } else if (reward.type === 'GEMS') {
            next = addCurrency(next, { gems: reward.amount });
        } else {
            // It's a powerup
            const pType = reward.type as PowerUpType;
            next.inventory = {
                ...next.inventory,
                [pType]: (next.inventory[pType] || 0) + reward.amount
            };
        }

        // Mark Claimed
        if (track === 'free') {
            next.bpClaimedFree = [...next.bpClaimedFree, level];
        } else {
            next.bpClaimedPremium = [...next.bpClaimedPremium, level];
        }

        return next;
    });
};

const handleBuyBPPremium = () => {
    createStripeCheckout('price_premium_pass_placeholder');
};

const handleBuyPremiumWithGems = () => {
    if (canAfford(user, { gems: 750 })) {
        audioManager.playSFX('match_big');
        updateUser(prev => {
            const paid = spendCurrency(prev, { gems: 750 });
            if (!paid) return prev;
            return { ...paid, isPremiumPass: true };
        });
    }
};

const handleUsePowerUp = (type: PowerUpType): boolean => {
    if (user.inventory[type] > 0) {
        updateUser(prev => {
            // Mission Update for Use Booster
            const nextMissions = prev.bpMissions.map(m => {
                if (m.claimed) return m;
                if (m.type === GoalType.USE_BOOSTER) return { ...m, current: m.current + 1 };
                return m;
            });
            return {
                ...prev,
                inventory: { ...prev.inventory, [type]: prev.inventory[type] - 1 },
                bpMissions: nextMissions
            };
        });
            return true;
        }
        return false;
    };

    // --- MISSION PROGRESS HANDLER ---
    const handleMissionProgress = useCallback((type: GoalType, amount: number, item?: any) => {
        console.log('[MISSION UPDATE]', type, amount, item);

        updateUser(prev => {
            const nextMissions = prev.bpMissions.map(m => {
                if (m.claimed) return m;

                // Match mission type
                if (m.type === type) {
                    // Check for specific item matching if required
                    if (m.targetItem) {
                        if (m.targetItem === 'ANY' || m.targetItem === item) {
                            const newProgress = Math.min(m.target, m.current + amount);
                            console.log('[MISSION PROGRESS]', m.id, m.current, '->', newProgress);
                            return { ...m, current: newProgress };
                        }
                    } else {
                        // No specific item required
                        const newProgress = Math.min(m.target, m.current + amount);
                        console.log('[MISSION PROGRESS]', m.id, m.current, '->', newProgress);
                        return { ...m, current: newProgress };
                    }
                }

                // Special handling for color-specific missions
                if (type === GoalType.COLLECT && m.targetItem === item) {
                    const newProgress = Math.min(m.target, m.current + amount);
                    console.log('[MISSION PROGRESS]', m.id, m.current, '->', newProgress);
                    return { ...m, current: newProgress };
                }

                // Special handling for booster creation missions
                if (type === GoalType.CREATE_BOOSTER && m.type === GoalType.CREATE_BOOSTER) {
                    // Normalize item names for comparison
                    const normalizedItem = typeof item === 'string' ? item.toUpperCase() : item;
                    const normalizedTarget = typeof m.targetItem === 'string' ? m.targetItem.toUpperCase() : m.targetItem;
                    
                    // Map PowerUpType enum values to string names
                    const itemMatches = 
                        normalizedTarget === 'ANY' ||
                        normalizedTarget === normalizedItem ||
                        (normalizedTarget === PowerUpType.BOMB && (normalizedItem === 'BOMB' || normalizedItem === PowerUpType.BOMB)) ||
                        (normalizedTarget === PowerUpType.ELECTRIC && (normalizedItem === 'LIGHTNING' || normalizedItem === 'ELECTRIC' || normalizedItem === PowerUpType.ELECTRIC)) ||
                        (normalizedTarget === PowerUpType.COLOR_DRAIN && (normalizedItem === 'COLOR_BOMB' || normalizedItem === 'COLOR_DRAIN' || normalizedItem === PowerUpType.COLOR_DRAIN));
                    
                    if (itemMatches) {
                        const newProgress = Math.min(m.target, m.current + amount);
                        console.log('[MISSION PROGRESS - BOOSTER]', m.id, m.current, '->', newProgress, 'item:', item, 'target:', m.targetItem);
                        return { ...m, current: newProgress };
                    }
                }

                // Special handling for SCORE missions (Global accumulator)
                if (type === GoalType.SCORE && m.type === GoalType.SCORE) {
                    const newProgress = Math.min(m.target, m.current + amount);
                    return { ...m, current: newProgress };
                }

                return m;
            });

            // Only update if changes occurred to avoid re-renders
            if (JSON.stringify(prev.bpMissions) !== JSON.stringify(nextMissions)) {
                return { ...prev, bpMissions: nextMissions };
            }
            return prev;
        });
    }, [updateUser]);

    const handlePlayEvent = (eventId: string) => {
        if (eventId === 'boss-fight-event' || eventId === 'boss') {
            handleBossFightEvent();
        } else {
            // For other events, we might route differently, defaulting to map for now
            setView(ViewState.MAP);
        }
    };

    // --- SHOP HANDLERS ---
    const handleBuyBooster = (type: PowerUpType, cost: number, amount: number) => {
        if (canAfford(user, { coins: cost })) {
            const updated = spendCurrency(user, { coins: cost });
            if (updated) {
                updated.inventory = {
                    ...updated.inventory,
                    [type]: updated.inventory[type] + amount
                };
                updateUser(() => updated);
            }
        }
    }

    const handleBuyBoosterPack = (cost: number) => {
        if (canAfford(user, { coins: cost })) {
            const updated = spendCurrency(user, { coins: cost });
            if (updated) {
                updated.inventory = {
                    ...updated.inventory,
                    [PowerUpType.BOMB]: (updated.inventory[PowerUpType.BOMB] || 0) + 5,
                    [PowerUpType.ELECTRIC]: (updated.inventory[PowerUpType.ELECTRIC] || 0) + 5,
                    [PowerUpType.COLOR_DRAIN]: (updated.inventory[PowerUpType.COLOR_DRAIN] || 0) + 5,
                    [PowerUpType.HAMMER]: (updated.inventory[PowerUpType.HAMMER] || 0) + 5,
                    [PowerUpType.SHUFFLE]: (updated.inventory[PowerUpType.SHUFFLE] || 0) + 5
                };
                updateUser(() => updated);
                audioManager.playSFX('match_big');
                return true; // Return success
            }
        }
        return false;
    }

    const handleSubscribe = async () => {
        // Stripe removed.
        console.log('Subscription not available');
    }

    const handleCollectDailyReward = () => {
        const now = Date.now();
        if (!user.subscriptionActive) return;
        updateUser(prev => ({ ...prev, lastDailySubscriptionReward: now, inventory: { ...prev.inventory, [PowerUpType.BOMB]: prev.inventory[PowerUpType.BOMB] + 3, [PowerUpType.ELECTRIC]: prev.inventory[PowerUpType.ELECTRIC] + 3, [PowerUpType.COLOR_DRAIN]: prev.inventory[PowerUpType.COLOR_DRAIN] + 2, } }));
    }

    const handleCollectDailyLoginReward = () => {
        const now = Date.now();
        const oneDayMs = 24 * 60 * 60 * 1000;
        audioManager.playSFX('match_big');

        updateUser(prev => {
            const last = prev.lastDailyClaimTimestamp || 0;
            if (last && now - last < oneDayMs) return prev;

            const currentDay = prev.dailyLoginDay || 1;
            
            let coinsToAdd = 0;
            let gemsToAdd = 0;
            const inventory = { ...prev.inventory };

            if (currentDay === 1) {
                coinsToAdd = 1000;
            } else if (currentDay === 2) {
                coinsToAdd = 2000;
            } else if (currentDay === 3) {
                coinsToAdd = 1000;
                gemsToAdd = 10;
            } else if (currentDay === 4) {
                coinsToAdd = 3000;
            } else if (currentDay === 5) {
                gemsToAdd = 5;
                const pool = [PowerUpType.BOMB, PowerUpType.ELECTRIC];
                for(let i=0; i<3; i++) {
                    const p = pool[Math.floor(Math.random() * pool.length)];
                    inventory[p] = (inventory[p] || 0) + 1;
                }
            } else if (currentDay === 6) {
                gemsToAdd = 50;
            } else if (currentDay === 7) {
                coinsToAdd = 5000;
                gemsToAdd = 50;
                const pool = [PowerUpType.BOMB, PowerUpType.ELECTRIC, PowerUpType.COLOR_DRAIN];
                for(let i=0; i<5; i++) {
                    const p = pool[Math.floor(Math.random() * pool.length)];
                    inventory[p] = (inventory[p] || 0) + 1;
                }
            }

            const nextDay = currentDay >= 7 ? 1 : currentDay + 1;
            const nextStreak = (prev.dailyLoginStreak || 0) + 1;

            return {
                ...prev,
                coins: prev.coins + coinsToAdd,
                gems: prev.gems + gemsToAdd,
                inventory,
                lastDailyClaimTimestamp: now,
                dailyLoginDay: nextDay,
                dailyLoginStreak: nextStreak
            };
        });
    }

    const handleConvertGemsToCoins = (gemCost: number, coinAmount: number) => {
        if (canAfford(user, { gems: gemCost })) {
            const updated = spendCurrency(user, { gems: gemCost });
            if (updated) {
                const finalUpdated = addCurrency(updated, { coins: coinAmount });
                updateUser(() => finalUpdated);
            }
        }
    }

    const handleBuyMysteryBox = (gemCost: number): { type: string, amount: number, label: string } | null => {
        if (!canAfford(user, { gems: gemCost })) return null;

        const rewards = [
            { type: PowerUpType.BOMB, amount: 5, label: 'Bomb Boosters', weight: 20 },
            { type: PowerUpType.ELECTRIC, amount: 5, label: 'Electric Boosters', weight: 20 },
            { type: PowerUpType.COLOR_DRAIN, amount: 3, label: 'Color Bombs', weight: 15 },
            { type: 'COINS', amount: 200, label: 'Gold Coins', weight: 15 },
            { type: 'GEMS', amount: 50, label: 'Big Gem Win', weight: 5 }
        ];

        const totalWeight = rewards.reduce((sum, item) => sum + item.weight, 0);
        let random = Math.random() * totalWeight;
        let selectedReward = rewards[0];

        for (const reward of rewards) {
            if (random < reward.weight) {
                selectedReward = reward;
                break;
            }
            random -= reward.weight;
        }

        const updated = spendCurrency(user, { gems: gemCost });
        if (updated) {
            let finalUpdated = updated;

            if (selectedReward.type === 'COINS') {
                finalUpdated = addCurrency(updated, { coins: selectedReward.amount });
            } else if (selectedReward.type === 'GEMS') {
                finalUpdated = addCurrency(updated, { gems: selectedReward.amount });
            } else {
                finalUpdated.inventory = {
                    ...updated.inventory,
                    [selectedReward.type]: updated.inventory[selectedReward.type] + selectedReward.amount
                };
            }

            updateUser(() => finalUpdated);
        }

        return selectedReward;
    }

    const handleSpinWheel = (): { rewardIndex: number, reward: any } | null => {
        const now = Date.now();
        const today = new Date(now);
        const lastSpin = new Date(user.lastFreeLuckySpin || 0);
        
        // Check if same day (reset at midnight)
        const isSameDay = today.getFullYear() === lastSpin.getFullYear() &&
                          today.getMonth() === lastSpin.getMonth() &&
                          today.getDate() === lastSpin.getDate();

        if (isSameDay && user.lastFreeLuckySpin !== 0) return null;

        const totalWeight = WHEEL_REWARDS.reduce((sum, item) => sum + item.weight, 0);
        let random = Math.random() * totalWeight;
        let selectedReward = WHEEL_REWARDS[0];
        let selectedIndex = 0;

        for (let i = 0; i < WHEEL_REWARDS.length; i++) {
            const item = WHEEL_REWARDS[i];
            if (random < item.weight) {
                selectedReward = item;
                selectedIndex = i;
                break;
            }
            random -= item.weight;
        }

        let updated = { ...user, lastFreeLuckySpin: now };

        if (selectedReward.type === 'COINS') {
            updated = addCurrency(updated, { coins: selectedReward.amount });
        } else if (typeof selectedReward.type === 'string' && selectedReward.type.startsWith('GEMS')) {
            updated = addCurrency(updated, { gems: selectedReward.amount });
        } else {
            updated.inventory = {
                ...updated.inventory,
                [selectedReward.type]: updated.inventory[selectedReward.type] + selectedReward.amount
            };
        }

        updateUser(() => updated);
        return { rewardIndex: selectedIndex, reward: selectedReward };
    }

    const handleClaimDoubleReward = (reward: any) => {
        let updated = { ...user };

        if (reward.type === 'COINS') {
            updated = addCurrency(updated, { coins: reward.amount });
        } else if (typeof reward.type === 'string' && reward.type.startsWith('GEMS')) {
            updated = addCurrency(updated, { gems: reward.amount });
        } else {
            updated.inventory = {
                ...updated.inventory,
                [reward.type]: updated.inventory[reward.type] + reward.amount
            };
        }

        updateUser(() => updated);
    }

    // --- QUEST PROGRESS MANAGEMENT ---
    const updateQuestProgress = useCallback((type: GoalType, amount: number, item?: any) => {
        console.log('[QUEST UPDATE]', type, amount, item);
        const storedQuests = localStorage.getItem(QUEST_STORAGE_KEY);
        let quests: Quest[] = storedQuests ? JSON.parse(storedQuests) : [];

        let updated = false;
        const updatedQuests = quests.map(quest => {
            if (quest.claimed) return quest;

            // Check if quest matches the event type
            if (quest.type === type) {
                // Check for item match OR if it's a type that doesn't require item (like WIN_LEVEL)
                const isMatch = 
                    type === GoalType.WIN_LEVEL ||
                    !quest.targetItem || 
                    quest.targetItem === 'ANY' || 
                    quest.targetItem === item;

                if (isMatch) {
                    const newProgress = Math.min(quest.target, quest.current + amount);
                    console.log('[QUEST PROGRESS]', quest.id, quest.current, '->', newProgress);
                    updated = true;
                    return { ...quest, current: newProgress };
                }
            }

            return quest;
        });

        if (updated) {
            localStorage.setItem(QUEST_STORAGE_KEY, JSON.stringify(updatedQuests));
            // Trigger a re-render by updating a dummy state or using an event
            window.dispatchEvent(new CustomEvent('questsUpdated', { detail: updatedQuests }));
        }
    }, []);

    const getNextExpiry = (frame: QuestTimeFrame): number => {
        const now = new Date();
        if (frame === QuestTimeFrame.DAILY) {
            const tomorrow = new Date(now);
            tomorrow.setHours(24, 0, 0, 0);
            return tomorrow.getTime();
        } else if (frame === QuestTimeFrame.WEEKLY) {
            const nextWeek = new Date(now);
            const day = now.getDay();
            const diff = now.getDate() - day + (day === 0 ? -6 : 1) + 7;
            nextWeek.setDate(diff);
            nextWeek.setHours(0, 0, 0, 0);
            return nextWeek.getTime();
        } else {
            const nextMonth = new Date(now);
            nextMonth.setMonth(nextMonth.getMonth() + 1);
            nextMonth.setDate(1);
            nextMonth.setHours(0, 0, 0, 0);
            return nextMonth.getTime();
        }
    };

    // --- MISSION EVENT SYSTEM LISTENERS ---
    useEffect(() => {
        const handleMatchMade = (payload: { count: number, color: string }) => {
            handleMissionProgress(GoalType.MATCH_TOTAL, payload.count);
            handleMissionProgress(GoalType.COLLECT, payload.count, payload.color);
            // Also update quest progress
            updateQuestProgress(GoalType.MATCH_TOTAL, payload.count);
            updateQuestProgress(GoalType.COLLECT, payload.count, payload.color);
        };

        const handleBoosterCreated = (payload: { type: PowerUpType }) => {
            handleMissionProgress(GoalType.CREATE_BOOSTER, 1, payload.type);
            updateQuestProgress(GoalType.CREATE_BOOSTER, 1, payload.type);
            if (payload.type === PowerUpType.BOMB) {
                handleMissionProgress(GoalType.CREATE_BOOSTER, 1, 'BOMB');
                updateQuestProgress(GoalType.CREATE_BOOSTER, 1, 'BOMB');
            } else if (payload.type === PowerUpType.ELECTRIC) {
                handleMissionProgress(GoalType.CREATE_BOOSTER, 1, 'LIGHTNING');
                updateQuestProgress(GoalType.CREATE_BOOSTER, 1, 'LIGHTNING');
            } else if (payload.type === PowerUpType.COLOR_DRAIN) {
                handleMissionProgress(GoalType.CREATE_BOOSTER, 1, 'COLOR_BOMB');
                updateQuestProgress(GoalType.CREATE_BOOSTER, 1, 'COLOR_BOMB');
            }
        };

        const handleBoosterUsed = (payload: { type: string }) => {
            handleMissionProgress(GoalType.USE_BOOSTER, 5);
            updateQuestProgress(GoalType.USE_BOOSTER, 5);
        };

        const handleLevelWon = (payload: { levelId: number, score: number, stars: number }) => {
            // Debug sound to confirm event received
            audioManager.playSFX('match_big'); 
            handleMissionProgress(GoalType.WIN_LEVEL, 1);
            updateQuestProgress(GoalType.WIN_LEVEL, 1);
        };

        const handlePointsGained = (payload: { amount: number }) => {
            handleMissionProgress(GoalType.SCORE, payload.amount);
            updateQuestProgress(GoalType.SCORE, payload.amount);
        };

        const handleGemDestroyed = (payload: { color: string, count: number }) => {
            handleMissionProgress(GoalType.COLLECT, payload.count, payload.color);
            updateQuestProgress(GoalType.COLLECT, payload.count, payload.color);
        };

        // Register event listeners
        missionEvents.on('matchMade', handleMatchMade);
        missionEvents.on('boosterCreated', handleBoosterCreated);
        missionEvents.on('boosterUsed', handleBoosterUsed);
        missionEvents.on('levelWon', handleLevelWon);
        missionEvents.on('pointsGained', handlePointsGained);
        missionEvents.on('gemDestroyed', handleGemDestroyed);

        // Cleanup listeners on unmount
        return () => {
            missionEvents.off('matchMade', handleMatchMade);
            missionEvents.off('boosterCreated', handleBoosterCreated);
            missionEvents.off('boosterUsed', handleBoosterUsed);
            missionEvents.off('levelWon', handleLevelWon);
            missionEvents.off('pointsGained', handlePointsGained);
            missionEvents.off('gemDestroyed', handleGemDestroyed);
        };
    }, [handleMissionProgress, updateQuestProgress]);

    // --- QUEST CLAIM HANDLER ---
    useEffect(() => {
        const handleQuestClaimed = (event: CustomEvent) => {
            const { coins, gems, questId } = event.detail;
            console.log('[QUEST CLAIMED]', { coins, gems, questId });

            // Update user with rewards
            updateUser(prev => ({
                ...prev,
                coins: prev.coins + coins,
                gems: prev.gems + gems
            }));

            audioManager.playSFX('match_big');
        };

        window.addEventListener('questClaimed', handleQuestClaimed as EventListener);

        return () => {
            window.removeEventListener('questClaimed', handleQuestClaimed as EventListener);
        };
    }, [updateUser]);

    // --- VIEW HANDLER ---
    const handleChangeView = (newView: ViewState, levelId?: number) => {
        if (newView !== ViewState.QUESTS) setQuestInitialTab('REGULAR');
        if (levelId) setSelectedLevelId(levelId);
        setView(newView);
    }

    const handleLevelSelect = (levelId: number) => {
        audioManager.playSFX('click');
        setSelectedLevelId(levelId);
        setView(ViewState.GAME);
    };

    const handleGameWin = (score: number, stars: number) => {
        if (selectedLevelId === BOSS_LEVEL_ID || selectedLevelId === 'boss-fight-event') {
             setView(ViewState.HOME);
             return;
        }

        // Grant Fixed Battle Pass XP (20 XP) - NEVER DOUBLED
        addBpXp(20);

        updateUser(prev => {
             if (typeof selectedLevelId !== 'number') return prev;
             
             const currentStars = prev.levelStars[selectedLevelId] || 0;
             const isNew = !prev.completedLevels.includes(selectedLevelId);
             
             let next = { ...prev };
             if (stars > currentStars) {
                 next.levelStars = { ...next.levelStars, [selectedLevelId]: stars };
                 next.stars += (stars - currentStars);
             }
             if (isNew) {
                 next.completedLevels = [...next.completedLevels, selectedLevelId];
                 next.maxMapLevel = Math.max(next.maxMapLevel, selectedLevelId + 1);
             }
             return next;
        });
        
        setView(ViewState.MAP);
    };

    const handleGameLose = () => {
        if (selectedLevelId === BOSS_LEVEL_ID || selectedLevelId === 'boss-fight-event') {
             setView(ViewState.HOME);
        } else {
             setView(ViewState.MAP);
        }
    };

    useEffect(() => {
        if (view !== ViewState.GAME) {
            setIsGamePaused(false);
        }
    }, [view]);

    const shouldPlayMusic = useMemo(() => {
        const viewAllowsMusic = view === ViewState.HOME || view === ViewState.MAP || view === ViewState.GAME;
        return viewAllowsMusic && !isSettingsOpen && !isGamePaused && isTabVisible;
    }, [view, isSettingsOpen, isGamePaused, isTabVisible]);

    useEffect(() => {
        if (shouldPlayMusic) {
            audioManager.playBackgroundMusic();
        } else {
            audioManager.stopBackgroundMusic();
        }
    }, [shouldPlayMusic]);

    if (showIntro) return <IntroAnimation onComplete={() => setShowIntro(false)} />;

    if (isLoading) return <div className="w-full h-screen flex flex-col items-center justify-center bg-slate-900 text-white"><Loader size={48} className="animate-spin text-indigo-500 mb-4" /><h2 className="text-xl font-bold">Loading...</h2></div>;

    if (!user.user_id && !user.isGuest) {
        return (
            <div className="w-full h-screen flex flex-col font-sans text-slate-100 overflow-hidden bg-slate-900">
                <HomeView user={DEFAULT_USER} changeView={handleChangeView} onOpenLeaderboard={() => { }} />
            </div>
        )
    }

    return (
        <div className="w-full h-screen flex flex-col font-sans text-slate-100 overflow-hidden select-none font-fredoka bg-slate-900" style={{ backgroundImage: `url('https://i.postimg.cc/XJsX3S55/Flux-Dev-A-vibrant-yet-soothing-2D-background-for-a-match3-mob-1-(1).jpg')`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
            <div className="absolute inset-0 bg-slate-900/60 pointer-events-none -z-0"></div>
            <div className="relative z-10 flex flex-col h-full">
                {isHappyHourActive && user.happyHourStart && (
                    <HappyHourBanner 
                        startTime={user.happyHourStart} 
                        durationMs={2 * 60 * 60 * 1000} 
                        isActive={isHappyHourActive} 
                    />
                )}
                {showLevelRushToast && (
                    <LevelRushNotification 
                        onClose={() => setShowLevelRushToast(false)}
                        onGoToShop={() => {
                            setShowLevelRushToast(false);
                            handleChangeView(ViewState.SHOP);
                        }}
                    />
                )}
                {(view !== ViewState.GAME && view !== ViewState.BATTLE_PASS) && <TopBar
                    user={safeUser}
                    onOpenShop={() => handleChangeView(ViewState.SHOP)}
                    onBuyLives={(amt, cost) => {
                        if (canAfford(safeUser, { coins: cost })) {
                            const updated = spendCurrency(safeUser, { coins: cost });
                            if (updated) {
                                updated.lives = Math.min(updated.maxLives, updated.lives + amt);
                                updateUser(() => updated);
                            }
                        }
                    }}
                    onSelectUltimate={(u) => updateUser(p => ({ ...p, selectedUltimate: u }))}
                    onSettingsOpenChange={setIsSettingsOpen}
                    onNavigateToSettings={() => handleChangeView(ViewState.SETTINGS)}
                />}

                {view === ViewState.HOME && <HomeView 
                    user={safeUser} 
                    changeView={handleChangeView} 
                    onOpenLeaderboard={() => setShowLeaderboard(true)} 
                    onCollectDailyLoginReward={handleCollectDailyLoginReward} 
                    onBossFightEvent={handleBossFightEvent}
                    onSpinWheel={handleSpinWheel}
                    onClaimDoubleReward={handleClaimDoubleReward}
                    onSelectUltimate={(type) => {
                        updateUser(prev => ({ ...prev, selectedUltimate: type }));
                    }}
                />}

                {view === ViewState.EVENTS && (
                    <EventsView
                        user={safeUser}
                        onBack={() => handleChangeView(ViewState.HOME)}
                        onUpdateUser={setUser}
                        onPlayEvent={handlePlayEvent}
                    />
                )}

                {view === ViewState.MAP && <StageSelectView user={safeUser} onSelectLevel={handleLevelSelect} onBack={() => handleChangeView(ViewState.HOME)} />}

                {view === ViewState.GAME && selectedLevelId && (
                    <GameView
                        levelId={selectedLevelId}
                        user={safeUser}
                        onWin={handleGameWin}
                        onLose={handleGameLose}
                        onQuit={() => {
                            if (selectedLevelId === BOSS_LEVEL_ID || selectedLevelId === 'boss-fight-event') {
                                handleChangeView(ViewState.HOME);
                            } else {
                                handleChangeView(ViewState.MAP);
                            }
                        }}
                        usePowerUp={handleUsePowerUp}
                        onBuyMoves={(cost) => {
                            if (canAfford(safeUser, { coins: cost })) {
                                const updated = spendCurrency(safeUser, { coins: cost });
                                if (updated) {
                                    // Add moves and boosters logic here
                                    updateUser(() => updated);
                                }
                            }
                        }}
                        onUpdateCharge={(charge) => updateUser(p => ({ ...p, ultimateCharge: charge }))}
                        onUpdateBossHp={(hp) => updateUser(prev => ({ ...prev, bossState: { ...prev.bossState, currentHp: hp } }))}
                        onUpdateMission={handleMissionProgress}
                        onPauseStateChange={setIsGamePaused}
                    />
                )}

                {view === ViewState.QUESTS && (
                    <QuestView
                        onBack={() => handleChangeView(ViewState.HOME)}
                        bpMissions={user.bpMissions}
                        onClaimBPMission={handleClaimBPMission}
                        initialTab={questInitialTab}
                    />
                )}

                {view === ViewState.BATTLE_PASS && (
                    <BattlePassView
                        user={safeUser}
                        onBack={() => handleChangeView(ViewState.HOME)}
                        onClaimReward={handleClaimBPReward}
                        onBuyPremium={handleBuyBPPremium}
                        onBuyPremiumWithGems={handleBuyPremiumWithGems}
                        onOpenMissions={() => {
                            setQuestInitialTab('BATTLE_PASS');
                            handleChangeView(ViewState.QUESTS);
                        }}
                    />
                )}

                {view === ViewState.PROFILE && (
                    <ProfileView
                        user={safeUser}
                        onBack={() => handleChangeView(ViewState.HOME)}
                        onUpdateUser={(u) => updateUser(() => u)}
                    />
                )}

                {view === ViewState.SHOP && (
                    <ShopView
                        user={safeUser}
                        onBack={() => handleChangeView(ViewState.HOME)}
                        onBuyLives={(amt, cost) => {
                            if (canAfford(safeUser, { coins: cost })) {
                                const updated = spendCurrency(safeUser, { coins: cost });
                                if (updated) {
                                    updated.lives = Math.min(updated.maxLives + 5, updated.lives + amt);
                                    updateUser(() => updated);
                                }
                            }
                        }}
                        onBuyBundle={(cost, name) => {
                            let gemsToAdd = 0;
                            if (name.includes('200')) gemsToAdd = 200;
                            else if (name.includes('500')) gemsToAdd = 500;
                            else if (name.includes('1000')) gemsToAdd = 1000;

                            if (gemsToAdd > 0 && canAfford(safeUser, { coins: cost })) {
                                const updated = spendCurrency(safeUser, { coins: cost });
                                if (updated) {
                                    const finalUpdated = addCurrency(updated, { gems: gemsToAdd });
                                    updateUser(() => finalUpdated);
                                }
                            }
                        }}
                        onSubscribe={handleSubscribe}
                        onCollectDailyReward={handleCollectDailyReward}
                        onBuyBooster={handleBuyBooster}
                        onBuyBoosterPack={handleBuyBoosterPack}
                        onConvertGemsToCoins={handleConvertGemsToCoins}
                        onBuyMysteryBox={handleBuyMysteryBox}
                        onSpinWheel={handleSpinWheel}
                        onBuyUltimateCrate={(cost) => {
                            if (!canAfford(safeUser, { gems: cost })) return null;

                            const allTypes = [UltimateType.MISSILE, UltimateType.MACHINE_GUN, UltimateType.LASER_BEAM, UltimateType.ORB_EXPLOSION];
                            const availableTypes = allTypes.filter(t => !safeUser.unlockedUltimates.includes(t));

                            if (availableTypes.length === 0) {
                                // User owns all ultimates in this crate
                                return null;
                            }

                            const selected = availableTypes[Math.floor(Math.random() * availableTypes.length)];

                            const updated = spendCurrency(safeUser, { gems: cost });
                            if (updated) {
                                updated.unlockedUltimates = [...updated.unlockedUltimates, selected];
                                updateUser(() => updated);
                            }

                            return selected;
                        }}
                        onShowLoginRequired={() => setShowLoginRequiredModal(true)}
                    />
                )}

                {view === ViewState.SETTINGS && (
                    <SettingsView
                        user={safeUser}
                        onBack={() => handleChangeView(ViewState.HOME)}
                    />
                )}
            </div>
            <LeaderboardModal
                isOpen={showLeaderboard}
                onClose={() => setShowLeaderboard(false)}
                user={safeUser}
                onUpdateUser={(u) => updateUser(() => u)}
            />

            {showLoginRequiredModal && (
                <LoginRequiredModal
                    onClose={() => setShowLoginRequiredModal(false)}
                    onLogin={() => {
                        setShowLoginRequiredModal(false);
                        supabase.auth.signInWithOAuth({ provider: 'google' });
                    }}
                />
            )}
        </div>
    );
};
export default App;
