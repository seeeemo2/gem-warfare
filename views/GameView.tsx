import React, { useState, useEffect, useRef, CSSProperties, useCallback } from 'react';
import {
    GRID_ROWS,
    GRID_COLS,
    ULTIMATE_ICONS,
    BOSS_STATS,
    ULTIMATE_CHARGE_RATES,
    DAMAGE_VALUES,
    BOSS_LEVEL_ID,
    BOSS_IMAGE_URL,
    BOSS_ATTEMPTS_PER_DAY,
    BOSS_DURATION_MS,
    POWERUP_IMAGES,
    COIN_URL,
    GEM_STYLES,
    OBSTACLE_STYLES,
    XP_TO_LEVEL_UP,
    MAX_LIVES,
    LIFE_REGEN_MS,
    ULTIMATE_CHARGE
} from '../constants';
import { GemType, PowerUpType, ObstacleType, GoalType, GameStatus, UltimateType } from '../types';
import { StageManager } from '../utils/stageManager';
import { missionEvents } from '../utils/missionEvents';
import { isEventActive, getActiveUserEvent, useBossAttempt, getBossAttemptsRemaining, saveBossProgress, resetBossProgress, loadBossProgress } from '../utils/eventManager';
import { audioManager } from '../utils/audioManager';
import {
    createBoard,
    hasPossibleMove,
    findMatches,
    handleDamageObstacles,
    isValidSwap,
    spawnBombRandomTile,
    activatePowerUp,
    checkPowerUpCombinations,
    shuffleBoard
} from '../utils/gameLogic';
import { UserProgress, LevelConfig, Tile } from '../types';

// Helper function for goal labels
const getGoalLabel = (goal: any) => {
    switch (goal.type) {
        case GoalType.SCORE: return `Score ${goal.target.toLocaleString()}`;
        case GoalType.COLLECT: 
            return `Collect ${goal.target} ${goal.targetItem?.toLowerCase() || 'gems'}`;
        case GoalType.DESTROY: 
            return `Destroy ${goal.target} ${goal.targetItem?.toLowerCase().replace('_', ' ') || 'obstacles'}`;
        case GoalType.USE_BOOSTER: return `Use ${goal.target} Boosters`;
        case GoalType.CREATE_BOOSTER: 
            const item = goal.targetItem === 'BOMB' ? 'Bombs' : goal.targetItem === 'LIGHTNING' ? 'Lightnings' : 'Boosters';
            return `Create ${goal.target} ${item}`;
        case GoalType.DEFEAT_BOSS: return `Defeat the Boss!`;
        default: return 'Complete objective';
    }
};

const getGoalDescription = (goal: any) => {
    switch (goal.type) {
        case GoalType.SCORE: return "Earn points by matching gems and using boosters.";
        case GoalType.COLLECT: return `Match 3+ ${goal.targetItem?.toLowerCase() || 'gems'} to collect them.`;
        case GoalType.DESTROY: return `Clear ${goal.targetItem?.toLowerCase().replace('_', ' ') || 'obstacles'} by matching next to them.`;
        case GoalType.USE_BOOSTER: return "Activate any booster power-up during the game.";
        case GoalType.CREATE_BOOSTER: return `Match 4 or 5 gems to create a ${goal.targetItem?.toLowerCase() || 'special'} booster.`;
        case GoalType.DEFEAT_BOSS: return "Reduce the Boss HP to zero to win!";
        default: return "Complete the required task.";
    }
};

const getGoalIcon = (goal: any) => {
    if (goal.type === GoalType.SCORE) return <Trophy className="w-5 h-5 text-yellow-400" />;
    if (goal.type === GoalType.USE_BOOSTER) return <Zap className="w-5 h-5 text-purple-400" />;
    if (goal.type === GoalType.CREATE_BOOSTER) return <Disc className="w-5 h-5 text-pink-400" />;
    if (goal.type === GoalType.DEFEAT_BOSS) return <Target className="w-5 h-5 text-red-500" />;
    
    // For Gems/Obstacles, we might want to return a specific color dot or icon
    if (goal.type === GoalType.COLLECT) {
        const colors: Record<string, string> = {
            'RED': 'bg-red-500', 'BLUE': 'bg-blue-500', 'GREEN': 'bg-green-500', 
            'YELLOW': 'bg-yellow-400', 'PURPLE': 'bg-purple-500', 'ORANGE': 'bg-orange-500'
        };
        const colorClass = colors[goal.targetItem] || 'bg-white';
        return <div className={`w-4 h-4 rounded-full ${colorClass} border border-white shadow-sm`} />;
    }
    
    if (goal.type === GoalType.DESTROY) {
        if (goal.targetItem === ObstacleType.BOX) return <Box className="w-5 h-5 text-amber-700" />;
        if (goal.targetItem === ObstacleType.ICE) return <Hexagon className="w-5 h-5 text-cyan-300" />;
    }
    
    return <Check className="w-5 h-5 text-green-400" />;
};

// Fallback boss icon component
const BossIcon = () => (
    <div className="w-full h-full flex items-center justify-center">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
    </div>
);
import { PowerUpCombination, executePowerUpCombination } from '../utils/powerupManager';
import { useEffectsManager } from '../utils/effectsManager';
import { adsManager } from '../utils/adsManager';
import AdRewardToast from '../components/AdRewardToast';
import LuckyBonusModal from '../components/LuckyBonusModal';
import { Rocket, Target, ChevronLeft, Hexagon, Trophy, Check, ListChecks, Box, Crosshair, Zap, Disc, Video } from 'lucide-react';

interface GameViewProps {
    levelId: number | string; // Allow string for boss fight event
    user: UserProgress;
    onWin: (score: number, stars: number, doubled?: boolean) => void;
    onLose: () => void;
    onQuit: () => void;
    usePowerUp: (type: PowerUpType) => boolean;
    onBuyMoves: (cost: number) => void;
    onUpdateCharge: (newCharge: number) => void;
    onUpdateBossHp: (hp: number) => void;
    onUpdateMission: (type: GoalType, amount: number, item?: any) => void;
    onUpdateUser?: (user: UserProgress) => void;
    onPauseStateChange?: (paused: boolean) => void;
}

// Interface for Active Missile Animation
interface ActiveMissile {
    id: number;
    targetR: number;
    targetC: number;
    startX: number;
    startY: number;
    type: 'MISSILE' | 'BULLET';
}

export const GameView = ({ levelId, user, onWin, onLose, onQuit, usePowerUp, onBuyMoves, onUpdateCharge, onUpdateBossHp, onUpdateMission, onUpdateUser, onPauseStateChange }: GameViewProps) => {
    // Check if this is a Boss Fight event
    const isBossFightEvent = levelId === 'boss-fight-event';
    const activeEvent = getActiveUserEvent(user);
    const isBossFight = isBossFightEvent && isEventActive(user, 'boss_fight');
    const [levelConfig, setLevelConfig] = useState<LevelConfig>(
        isBossFightEvent ? StageManager.getLevelConfig(BOSS_LEVEL_ID) : StageManager.getLevelConfig(levelId as number)
    );
    const [board, setBoard] = useState<Tile[][]>([]);
    const [showWinPopup, setShowWinPopup] = useState(false);
    const [showLosePopup, setShowLosePopup] = useState(false);
    const [showEventComplete, setShowEventComplete] = useState(false);
    const [selectedTile, setSelectedTile] = useState<{ r: number, c: number } | null>(null);

    const [movesLeft, setMovesLeft] = useState(levelConfig.isBossLevel ? 50 : levelConfig.moves);
    const [initialMoves] = useState(levelConfig.isBossLevel ? 50 : levelConfig.moves);
    const [score, setScore] = useState(0);

    // Goal Tracking
    const [goalsProgress, setGoalsProgress] = useState<number[]>(new Array(levelConfig.goals.length).fill(0));
    const [gameStatus, setGameStatus] = useState<GameStatus>(GameStatus.PLAYING);

    // Processing Lock
    const isProcessingRef = useRef(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [activeBoosterMode, setActiveBoosterMode] = useState<PowerUpType | null>(null);

    // --- ANIMATION STATES ---
    const [electricAnim, setElectricAnim] = useState<{ r: number, c: number } | null>(null);
    const [bombAnim, setBombAnim] = useState<{ r: number, c: number } | null>(null);
    const [laserAnim, setLaserAnim] = useState<{ r: number, c: number }[] | null>(null);
    const [orbAnim, setOrbAnim] = useState<{ r: number, c: number } | null>(null);
    const [colorAnim, setColorAnim] = useState<boolean>(false);
    const [isStuck, setIsStuck] = useState(false);

    const [screenShake, setScreenShake] = useState(false);

    // --- VISUAL EFFECTS MANAGER ---
    const {
        floatingTexts,
        particles,
        screenShakeIntensity,
        isCinematicMode,
        redVignette,
        spawnFloatingText,
        spawnParticles,
        triggerScreenShake,
        triggerDamageVignette,
        triggerCinematic
    } = useEffectsManager();

    // --- MISSILE STATES ---
    const [activeMissiles, setActiveMissiles] = useState<ActiveMissile[]>([]);
    const [missileTargets, setMissileTargets] = useState<{ r: number, c: number }[]>([]);
    const ultButtonRef = useRef<HTMLButtonElement>(null);

    // --- BOSS STATE ---
    const isBossLevel: boolean = !!levelConfig.isBossLevel;
    // Ensure boss HP is properly initialized and capped at BOSS_MAX_HP
    const savedBossHp = user.bossState?.currentHp;
    const initialBossHp = isBossLevel ?
        (savedBossHp && savedBossHp > 0 && savedBossHp <= BOSS_STATS.BOSS_MAX_HP ? savedBossHp : BOSS_STATS.BOSS_MAX_HP)
        : 0;
    const [bossHp, setBossHp] = useState(initialBossHp);
    const [bossMaxHp] = useState(BOSS_STATS.BOSS_MAX_HP);
    const [bossHitAnim, setBossHitAnim] = useState(false);

    // --- BOSS FIGHT STATE ---
    const [bossState, setBossState] = useState({
        hp: initialBossHp,
        maxHp: BOSS_STATS.BOSS_MAX_HP,
        isAttacking: false,
        attackCooldown: 0,
        lastAttackTime: 0
    });

    // --- ULTIMATE ABILITY STATE ---
    // Use Ref to track charge during game loop to avoid stale closures and race conditions
    const ultimateChargeRef = useRef(user.ultimateCharge || 0);
    const [isUltimateReady, setIsUltimateReady] = useState((user.ultimateCharge || 0) >= 100);

    // Sync Ref with Prop (Critical for Reset)
    useEffect(() => {
        ultimateChargeRef.current = user.ultimateCharge || 0;
    }, [user.ultimateCharge]);

    // Win rewards state
    const [winRewards, setWinRewards] = useState<{ xp: number; gold: number; stars: number; boosters?: any } | null>(null);
    const [rewardsDoubled, setRewardsDoubled] = useState(false);
    
    // Ad Reward Toast State
    const [showAdRewardToast, setShowAdRewardToast] = useState(false);
    const [showLuckyBonusModal, setShowLuckyBonusModal] = useState(false);
    const [adRewardDetails, setAdRewardDetails] = useState<{
        rewards: { xp?: number; gold?: number; boosters?: any };
        isHappyHour: boolean;
    } | null>(null);

    // --- ADS MANAGER ---
    const handleDoubleRewards = async () => {
        if (rewardsDoubled || !winRewards) return;

        try {
            await adsManager.showRewardedAd(() => {
                // Happy Hour Boost Logic
                const now = Date.now();
                const isHappyHour = user.happyHourStart && 
                                    (now >= user.happyHourStart) && 
                                    (now < user.happyHourStart + 2 * 60 * 60 * 1000);
                
                // Lucky Bonus Logic (20% Chance)
                const isLuckyBonus = Math.random() < 0.20;

                // Calculate rewards BEFORE state update for the toast
                const currentXp = winRewards.xp;
                const currentGold = winRewards.gold;
                const boostedXp = currentXp * 2;
                const boostedGold = currentGold * 2;
                let boostedBoosters = winRewards.boosters ? { ...winRewards.boosters } : {};

                // If Happy Hour is active, upgrade boosters!
                if (isHappyHour) {
                        // Double existing boosters
                        Object.keys(boostedBoosters).forEach(key => {
                            boostedBoosters[key as PowerUpType] = (boostedBoosters[key as PowerUpType] || 0) * 2;
                        });

                        // If no boosters, add a Color Bomb
                        if (Object.keys(boostedBoosters).length === 0) {
                            boostedBoosters[PowerUpType.COLOR_DRAIN] = 1;
                        }
                        
                        // Feedback
                        spawnFloatingText(GRID_COLS/2, GRID_ROWS/2, "HAPPY HOUR BOOST!", "gold");
                }

                // Apply Lucky Bonus (5 of EACH booster)
                if (isLuckyBonus) {
                    boostedBoosters[PowerUpType.BOMB] = (boostedBoosters[PowerUpType.BOMB] || 0) + 5;
                    boostedBoosters[PowerUpType.ELECTRIC] = (boostedBoosters[PowerUpType.ELECTRIC] || 0) + 5;
                    boostedBoosters[PowerUpType.COLOR_DRAIN] = (boostedBoosters[PowerUpType.COLOR_DRAIN] || 0) + 5;
                    boostedBoosters[PowerUpType.HAMMER] = (boostedBoosters[PowerUpType.HAMMER] || 0) + 5;
                    boostedBoosters[PowerUpType.SHUFFLE] = (boostedBoosters[PowerUpType.SHUFFLE] || 0) + 5;
                    
                    // Show Lucky Bonus Modal
                    setTimeout(() => setShowLuckyBonusModal(true), 500); // Small delay for effect
                }

                // Show Toast (Standard + Happy Hour)
                // If Lucky Bonus is shown, we might still want to show the toast or just let the modal handle the excitement.
                // The requirement says: "If they don't win, get normal reward".
                // We'll show the toast for the base/happy hour rewards, and the modal for the extra huge bonus.
                setAdRewardDetails({
                    rewards: {
                        xp: boostedXp - currentXp, // Show the ADDED amount
                        gold: boostedGold - currentGold, // Show the ADDED amount
                        boosters: boostedBoosters // Show total boosters gained
                    },
                    isHappyHour: !!isHappyHour
                });
                
                // Only show toast if NOT lucky bonus, to avoid UI clutter? 
                // Or show toast for the "Double" part and Modal for the "Bonus" part.
                // Let's show Toast always, and Modal on top if lucky.
                setShowAdRewardToast(true);

                setWinRewards(prev => {
                    if (!prev) return null;
                    return {
                        ...prev,
                        xp: boostedXp,
                        gold: boostedGold,
                        boosters: boostedBoosters
                    };
                });
                setRewardsDoubled(true);
                audioManager.playSFX('powerup_create');
            });
        } catch (error) {
            console.error("Ad failed or skipped", error);
            // Optionally show error toast
        }
    };

    // --- BOSS ATTACK EFFECT ---
    useEffect(() => {
        if (!isBossLevel || gameStatus !== GameStatus.PLAYING) return;

        const now = Date.now();
        const timeSinceLastAttack = now - bossState.lastAttackTime;
        const attackInterval = 10000; // 10 seconds between attacks

        if (timeSinceLastAttack >= attackInterval) {
            const attack = async () => {
                setBossState(prev => ({
                    ...prev,
                    isAttacking: true,
                    lastAttackTime: now
                }));

                setScreenShake(true);
                audioManager.playSFX('boss_attack');

                await new Promise(resolve => setTimeout(resolve, 1000));

                setScreenShake(false);
                setBossState(prev => ({
                    ...prev,
                    isAttacking: false
                }));
            };

            attack();
        }
    }, [movesLeft, gameStatus, isBossLevel]);

    // --- ULTIMATE CHARGE EFFECT ---
    // --- ULTIMATE CHARGE EFFECT ---
    useEffect(() => {
        if ((user.ultimateCharge || 0) >= 100 && !isUltimateReady) {
            setIsUltimateReady(true);
            audioManager.playSFX('ultimate_ready');
        } else if ((user.ultimateCharge || 0) < 100 && isUltimateReady) {
            setIsUltimateReady(false);
        }
    }, [user.ultimateCharge, isUltimateReady]);


    // --- DAMAGE CALCULATION ---
    const calculateDamage = (matchSize: number, isBooster: boolean = false, isCombo: boolean = false) => {
        if (isBooster) return DAMAGE_VALUES.BOOSTER;
        if (isCombo) return DAMAGE_VALUES.COMBO;

        switch (matchSize) {
            case 3: return DAMAGE_VALUES.MATCH_3;
            case 4: return DAMAGE_VALUES.MATCH_4;
            case 5: return DAMAGE_VALUES.MATCH_5;
            default: return 0;
        }
    };

    // --- BOSS FIGHT COMPLETION HANDLER ---
    const handleBossFightComplete = useCallback((won: boolean) => {
        if (won) {
            // Victory Logic
            audioManager.playSFX('boss_defeat');

            // Reset Boss Progress for next time
            const resetUser = resetBossProgress(user);

            // Grant rewards
            const xpReward = BOSS_STATS.BOSS_REWARDS.XP;
            const goldReward = BOSS_STATS.BOSS_REWARDS.GOLD;

            resetUser.xp = (resetUser.xp || 0) + xpReward;
            resetUser.coins = (resetUser.coins || 0) + goldReward;

            // Add boosters
            if (!resetUser.inventory) resetUser.inventory = {} as any;
            Object.entries(BOSS_STATS.BOSS_REWARDS.BOOSTERS).forEach(([type, count]) => {
                resetUser.inventory[type as PowerUpType] = (resetUser.inventory[type as PowerUpType] || 0) + count;
            });

            onUpdateUser?.(resetUser);

            setWinRewards({
                xp: xpReward,
                gold: goldReward,
                stars: 3,
                boosters: BOSS_STATS.BOSS_REWARDS.BOOSTERS
            });

            setShowWinPopup(true);
            setShowEventComplete(true);
            setTimeout(() => setShowEventComplete(false), 3000);

        } else {
            // Defeat Logic
            audioManager.playSFX('level_failed');

            // 1. Save current Boss HP
            const updatedUser = saveBossProgress(user, bossHp);

            // Note: Attempt is consumed on ENTRY, not exit.

            onUpdateUser?.(updatedUser);

            setShowLosePopup(true);
        }
    }, [user, bossHp, onUpdateUser]);

    // --- ULTIMATE ABILITY HANDLER ---
    const handleUltimateActivation = useCallback(() => {
        if (!isUltimateReady || gameStatus !== GameStatus.PLAYING) return;

        triggerCinematic();
        triggerScreenShake(3);

        if (isBossLevel) {
            setBossState(prev => {
                const newHp = Math.max(0, prev.hp - DAMAGE_VALUES.ULTIMATE);

                setBossHitAnim(true);
                setTimeout(() => setBossHitAnim(false), 300);
                audioManager.playSFX('ultimate_attack');

                onUpdateBossHp?.(newHp);

                if (newHp <= 0) {
                    handleBossFightComplete(true);
                }

                return {
                    ...prev,
                    hp: newHp
                };
            });
        }

        // Reset charge
        ultimateChargeRef.current = 0;
        onUpdateCharge(0);
        setIsUltimateReady(false);

    }, [isUltimateReady, gameStatus, isBossLevel, onUpdateBossHp, handleBossFightComplete, onUpdateCharge]);

    // Debug: Track ultimate charge changes
    useEffect(() => {
        console.log('Ultimate charge updated:', user.ultimateCharge);
    }, [user.ultimateCharge]);

    // --- BOARD INITIALIZATION ---
    useEffect(() => {
        // Initialize board when component mounts or levelConfig changes
        const levelIdToUse = isBossFightEvent ? BOSS_LEVEL_ID : (levelId as number);
        const newBoard = createBoard(levelIdToUse);
        setBoard(newBoard);
        console.log('Board initialized for level:', levelIdToUse, 'isBossLevel:', isBossLevel);
    }, [levelConfig, isBossFightEvent, levelId]);

    // Safety check: if the current board has no possible moves (even right after init), mark as stuck
    useEffect(() => {
        if (gameStatus !== GameStatus.PLAYING) return;
        if (isProcessingRef.current) return;
        if (!board || board.length === 0) return;

        const hasPlayableGem = board.some(row =>
            row.some(t => t.type !== GemType.EMPTY && t.obstacle !== ObstacleType.BOX)
        );

        if (hasPlayableGem && !hasPossibleMove(board)) {
            setIsStuck(true);
        }
    }, [board, gameStatus]);

    // Track combo count for ultimate charge bonus
    const [comboCount, setComboCount] = useState(0);

    // --- HANDLE MATCH FUNCTION ---
    const handleMatch = (matches: Tile[][]) => {
        if (isProcessingRef.current || gameStatus !== GameStatus.PLAYING) return;

        const matchCount = matches.length;
        const isCombo = matchCount > 1;
        let totalDamage = 0;

        matches.forEach(match => {
            const damage = calculateDamage(
                match.length,
                match.some(tile => tile.powerUp === 'BOMB' || tile.powerUp === 'ELECTRIC' || tile.powerUp === 'COLOR_DRAIN'),
                isCombo
            );
            totalDamage += damage;

            const chargeGain = isCombo ?
                ULTIMATE_CHARGE.COMBO :
                (match.length === 3 ? ULTIMATE_CHARGE.MATCH_3 :
                    match.length === 4 ? ULTIMATE_CHARGE.MATCH_4 :
                        ULTIMATE_CHARGE.MATCH_5);

            // Call helper with correct params
            handleUltimateCharge(match.length, isCombo, false, 0);

            // Visual Effects for Match
            const centerTile = match[Math.floor(match.length / 2)];
            // Calculate approximate screen position (simplified)
            const tileX = (centerTile.x * 45) + (window.innerWidth / 2) - (GRID_COLS * 22.5);
            const tileY = (centerTile.y * 45) + 150;

            spawnParticles(tileX, tileY, GEM_STYLES[centerTile.type]?.color || '#fff', 8);

            if (match.length >= 4 || isCombo) {
                triggerScreenShake(1);
            }

            if (damage > 0) {
                const text = isCombo ? `Combo +${damage}!` : `${damage}`;
                const color = isCombo ? '#fbbf24' : '#ffffff';
                const scale = isCombo ? 1.2 : 1.0;
                spawnFloatingText(tileX, tileY, text, color);
            }
        });

        if (isBossLevel && totalDamage > 0) {
            setBossState(prev => {
                const newHp = Math.max(0, prev.hp - totalDamage);
                const isDefeated = newHp <= 0;

                setBossHitAnim(true);
                setTimeout(() => setBossHitAnim(false), 300);

                // Visual Effects for Boss Hit
                triggerDamageVignette();
                triggerScreenShake(totalDamage > 1000 ? 2 : 1);
                spawnFloatingText(window.innerWidth / 2, 150, `-${totalDamage}`, '#ff0000');

                onUpdateBossHp?.(newHp);

                if (isDefeated) {
                    handleBossFightComplete(true);
                }

                return {
                    ...prev,
                    hp: newHp
                };
            });
        }
    };
    const handleUltimateCharge = (matchSize: number, isCombo = false, isBooster = false, comboStep = 0) => {
        // Don't charge if already at 100%
        if (ultimateChargeRef.current >= 100) return;

        let gain = 0;

        // 1. Base Match Charge
        if (matchSize === 3) gain += ULTIMATE_CHARGE.MATCH_3;
        else if (matchSize === 4) gain += ULTIMATE_CHARGE.MATCH_4;
        else if (matchSize >= 5) gain += ULTIMATE_CHARGE.MATCH_5;

        // 2. Booster Bonus (Creation or Use)
        if (isBooster) {
            gain += ULTIMATE_CHARGE.BOOSTER_USE;
        }

        // 3. Combo Step Bonus (only for chain steps > 1)
        if (isCombo && comboStep > 1) {
            gain += ULTIMATE_CHARGE.COMBO;
        }

        if (gain > 0) {
            const currentCharge = ultimateChargeRef.current;
            const newCharge = Math.min(100, currentCharge + gain);

            // Only update if we're actually increasing the charge
            if (newCharge > currentCharge) {
                ultimateChargeRef.current = newCharge;
                onUpdateCharge(newCharge);
            }
        }
    };

    // Handle power-up usage for ultimate charge
    const handlePowerUpCharge = () => {
        // Don't charge if already at 100%
        if (ultimateChargeRef.current >= 100) return;

        const gain = ULTIMATE_CHARGE.BOOSTER_USE; // 7% for power-up usage
        const currentCharge = ultimateChargeRef.current;
        const newCharge = Math.min(100, currentCharge + gain);

        // Only update if we're actually increasing the charge
        if (newCharge > currentCharge) {
            console.log(`Power-up charge: ${currentCharge}% + ${gain}% = ${newCharge}%`);
            ultimateChargeRef.current = newCharge;
            onUpdateCharge(newCharge);
            audioManager.playSFX('charge_up');
        }
    };

    // Handle ultimate ability usage
    const useUltimateAbility = () => {
        if (ultimateChargeRef.current < 100 || isProcessingRef.current) return false;

        // Reset charge to 0 after use
        ultimateChargeRef.current = 0;
        onUpdateCharge(0);
        return true;
    };

    // --- HELPERS ---
    const applyBossDamage = (dmg: number) => {
        if (!isBossLevel) return;

        setBossHp(prevHp => {
            const newHp = Math.max(0, prevHp - dmg);

            // Update Persistent State Immediately (or could debounce)
            // We need to access the parent updater, but here we only have 'user' prop.
            // Ideally, we should have an onUpdateUser prop, but for now we can rely on onWin to finalize.
            // HOWEVER, the requirement says "Boss HP must be persistent... saved in database/local storage".
            // Since we don't have a direct 'updateUser' prop here, we can assume the parent handles final save on win/lose.
            // BUT, to be safe for "crash/reload", we should probably update it.
            // Let's assume for this task that updating it on Win/Lose/Quit is sufficient,
            // OR we can hack it by mutating user object (bad practice) or adding a prop.
            // Given the constraints, I will add a side-effect to update the user state in App.tsx via a new prop or just
            // rely on the fact that we pass 'user' and if we modify it here it won't persist up.
            // Wait, I can't modify props.
            // I will assume the 'onWin' and 'onLose' and 'onQuit' will handle the saving of the final HP.
            // I will add a `onUpdateBossHp` prop to GameView to handle this correctly.

            if (newHp <= 0 && gameStatus !== GameStatus.WON) {
                setGameStatus(GameStatus.WON);
            }
            onUpdateBossHp(newHp);
            return newHp;
        });
    };

    // Unified Objective Tracker
    const trackObjectiveProgress = (type: GoalType, amount: number, item?: any) => {
        // 1. Update Battle Pass Missions
        onUpdateMission(type, amount, item);

        // 2. Update Local State (for Win Condition)
        setGoalsProgress(prev => {
            const next = [...prev];
            levelConfig.goals.forEach((g, i) => {
                if (g.type === type) {
                    // Check item match
                    if (g.type === GoalType.COLLECT && g.targetItem === item) {
                        next[i] += amount;
                    } else if (g.type === GoalType.DESTROY && g.targetItem === item) {
                        next[i] += amount;
                    } else if (g.type === GoalType.SCORE) {
                        next[i] += amount; // Allow tracking score directly in progress
                    } else if (g.type === GoalType.MATCH_TOTAL) {
                        next[i] += amount;
                    } else if (g.type === GoalType.CREATE_BOOSTER) {
                         // Check if targetItem matches (e.g. 'BOMB') or if generic
                         if (!g.targetItem || g.targetItem === item) {
                             next[i] += amount;
                         }
                    } else if (g.type === GoalType.USE_BOOSTER) {
                        next[i] += amount;
                    } else if (g.type === GoalType.WIN_LEVEL) {
                        next[i] += amount;
                    }
                }
            });
            return next;
        });
    };

const getLevelTarget = (level: number): number => {
    if (level === 1) return 10000;
    if (level === 2) return 12000;
    if (level === 3) return 15000;
    if (level === 4) return 18000;
    if (level === 5) return 22000;
    if (level === 6) return 26000;
    if (level === 7) return 30000;
    return 30000 + (level - 7) * 5000;
};

// Main Game Loop
const runGameLoop = async (startBoard: Tile[][], isUserAction: boolean = false) => {
    setIsProcessing(true);
    isProcessingRef.current = true;

    try {
        // --- HELPER FUNCTIONS ---
        const applyGravity = (curBoard: Tile[][]) => {
            let dropped = false;
            let slid = false;
            const newBoard = curBoard.map(row => row.map(tile => ({ ...tile, slideAnim: undefined, isFalling: false }))); // Reset animations
            const rows = GRID_ROWS;
            const cols = GRID_COLS;
            const movedThisIteration = new Set<string>();

            // Helper to check if a tile is empty
            const isEmpty = (r: number, c: number) => {
                if (r < 0 || r >= rows || c < 0 || c >= cols) return false;
                const t = newBoard[r][c];
                return t.type === GemType.EMPTY && t.obstacle === ObstacleType.NONE;
            };

            // Helper to check if a tile blocks movement (obstacle)
            const isBlocked = (r: number, c: number) => {
                if (r < 0 || r >= rows || c < 0 || c >= cols) return true;
                const tile = newBoard[r][c];
                // Only BOX blocks movement. ICE falls with the gem.
                return tile.obstacle === ObstacleType.BOX;
            };

            // Continue applying gravity until no more movements
            let hasChanges = true;
            let gravityLoops = 0;
            while (hasChanges && gravityLoops < 20) {
                hasChanges = false;
                gravityLoops++;
                movedThisIteration.clear();

                // Process from bottom to top for proper falling order
                for (let r = rows - 2; r >= 0; r--) {
                    for (let c = 0; c < cols; c++) {
                        const tile = newBoard[r][c];

                        // Skip empty tiles, obstacles that block, and already moved tiles
                        if (tile.type === GemType.EMPTY || isBlocked(r, c) || movedThisIteration.has(tile.id)) {
                            continue;
                        }

                        // Rule 1: Vertical fall (straight down only)
                        if (isEmpty(r + 1, c)) {
                            newBoard[r + 1][c] = { ...tile, y: r + 1, isFalling: true, slideAnim: undefined };
                            newBoard[r][c] = { ...newBoard[r][c], type: GemType.EMPTY, obstacle: ObstacleType.NONE, powerUp: undefined, isFalling: false, slideAnim: undefined };
                            movedThisIteration.add(tile.id);
                            dropped = true;
                            hasChanges = true;
                        }
                        // Rule 2: Diagonal slide (only when vertical path is blocked)
                        else if (isBlocked(r + 1, c)) {
                            // Check diagonal support and slide left
                            if (c > 0 && isEmpty(r, c - 1) && !isBlocked(r + 1, c - 1)) {
                                newBoard[r][c - 1] = { ...tile, x: c - 1, isFalling: false, slideAnim: 'left' };
                                newBoard[r][c] = { ...newBoard[r][c], type: GemType.EMPTY, obstacle: ObstacleType.NONE, powerUp: undefined, isFalling: false, slideAnim: undefined };
                                movedThisIteration.add(tile.id);
                                dropped = true;
                                slid = true;
                                hasChanges = true;
                            }
                            // Check diagonal support and slide right
                            else if (c < cols - 1 && isEmpty(r, c + 1) && !isBlocked(r + 1, c + 1)) {
                                newBoard[r][c + 1] = { ...tile, x: c + 1, isFalling: false, slideAnim: 'right' };
                                newBoard[r][c] = { ...newBoard[r][c], type: GemType.EMPTY, obstacle: ObstacleType.NONE, powerUp: undefined, isFalling: false, slideAnim: undefined };
                                movedThisIteration.add(tile.id);
                                dropped = true;
                                slid = true;
                                hasChanges = true;
                            }
                        }
                    }
                }

                // Refill empty spaces at top
                const colors = levelConfig.colors && levelConfig.colors.length > 0
                    ? levelConfig.colors
                    : [GemType.RED, GemType.BLUE, GemType.GREEN, GemType.YELLOW, GemType.PURPLE];

                for (let c = 0; c < cols; c++) {
                    for (let r = 0; r < rows; r++) {
                        if (isEmpty(r, c)) {
                            const newType = colors[Math.floor(Math.random() * colors.length)];
                            newBoard[r][c] = {
                                id: `new-${Date.now()}-${r}-${c}-${Math.random().toString(36).substr(2, 5)}`,
                                x: c,
                                y: r,
                                type: newType,
                                obstacle: ObstacleType.NONE,
                                layerHP: 0,
                                isMatched: false,
                                isFalling: true,
                                isSwapping: false,
                                slideAnim: undefined
                            };
                            dropped = true;
                        }
                    }
                }
            }

                return { board: newBoard, dropped, slid };
            };

            // Helper to check if a tile is empty

            let currentBoard = startBoard;
            let stable = false;
            let comboCount = 0;
            let loopSanity = 0;

            while (!stable && loopSanity < 25) {
                loopSanity++;
                let activityOccurred = false;

                // 1. GRAVITY & REFILL
                const { board: gravBoard, dropped, slid } = applyGravity(currentBoard);
                if (dropped) {
                    if (slid) audioManager.playSFX('slide_horizontal');
                    else audioManager.playSFX('gem_fall');

                    currentBoard = gravBoard;
                    setBoard([...currentBoard]);
                    await new Promise(r => setTimeout(r, 180));
                    activityOccurred = true;
                }

                // 2. RESOLVE MATCHES
                currentBoard = currentBoard.map(row => row.map(t => ({
                    ...t,
                    isMatched: false,
                    isFalling: false,
                    isSwapping: false
                })));

                const matches = findMatches(currentBoard);

                if (matches.length > 0) {
                    activityOccurred = true;
                    const maxMatch = Math.max(...matches.map(m => m.tiles.length));
                    audioManager.playSFX(maxMatch >= 5 ? 'match5' : maxMatch === 4 ? 'match4' : 'match3');

                    // --- ANIMATION STEP ---
                    const animBoard = currentBoard.map(r => r.map(t => ({ ...t })));
                    matches.forEach(m => {
                        m.tiles.forEach(t => {
                            animBoard[t.y][t.x].isMatched = true;

                            // Mark neighbors for obstacle animation
                            const neighbors = [
                                { r: t.y - 1, c: t.x }, { r: t.y + 1, c: t.x },
                                { r: t.y, c: t.x - 1 }, { r: t.y, c: t.x + 1 }
                            ];
                            neighbors.forEach(n => {
                                if (n.r >= 0 && n.r < GRID_ROWS && n.c >= 0 && n.c < GRID_COLS) {
                                    if (animBoard[n.r][n.c].obstacle !== ObstacleType.NONE) {
                                        animBoard[n.r][n.c].isCrumbling = true;
                                    }
                                }
                            });
                        });
                    });
                    setBoard(animBoard);
                    await new Promise(r => setTimeout(r, 300));

                    comboCount++;
                    let totalWaveDamage = 0;
                    let totalScoreGain = 0;

                    const newBoard = currentBoard.map(r => r.map(t => ({ ...t })));

                    matches.forEach(m => {
                        m.tiles.forEach(tile => {
                            newBoard[tile.y][tile.x] = { ...newBoard[tile.y][tile.x], type: GemType.EMPTY, powerUp: undefined };
                        });

                        if (m.createType && m.createAt) {
                            newBoard[m.createAt.r][m.createAt.c] = {
                                ...newBoard[m.createAt.r][m.createAt.c],
                                type: GemType.BOMB,
                                powerUp: m.createType,
                                isPowerUpSpawning: true
                            };

                            // Emit Mission Event for Battle Pass
                            missionEvents.emit('boosterCreated', { type: m.createType });

                            if (m.createType === PowerUpType.BOMB) trackObjectiveProgress(GoalType.CREATE_BOOSTER, 1, 'BOMB');
                            else if (m.createType === PowerUpType.ELECTRIC) trackObjectiveProgress(GoalType.CREATE_BOOSTER, 1, 'LIGHTNING');
                            else if (m.createType === PowerUpType.COLOR_DRAIN) trackObjectiveProgress(GoalType.CREATE_BOOSTER, 1, 'COLOR_BOMB');
                        }

                        const matchSize = m.tiles.length;
                        let scoreGain = 0;
                        if (matchSize === 3) scoreGain = 300;
                        else if (matchSize === 4) scoreGain = 400;
                        else if (matchSize >= 5) scoreGain = 500;

                        if (!isBossLevel) totalScoreGain += scoreGain;

                        const missionProgress = matchSize === 3 ? 1 : matchSize === 4 ? 2 : 3;
                        const gemColor = m.tiles[0].type;

                        missionEvents.emit('matchMade', { count: missionProgress, color: gemColor });
                        missionEvents.emit('gemDestroyed', { color: gemColor, count: missionProgress });
                        missionEvents.emit('pointsGained', { amount: scoreGain });

                        trackObjectiveProgress(GoalType.MATCH_TOTAL, missionProgress);
                        trackObjectiveProgress(GoalType.COLLECT, missionProgress, gemColor);
                        trackObjectiveProgress(GoalType.SCORE, scoreGain);

                        handleUltimateCharge(matchSize);

                        if (isBossLevel) {
                            let dmg = 0;
                            if (matchSize === 3) dmg = 300;
                            else if (matchSize === 4) dmg = 400;
                            else if (matchSize >= 5) dmg = 500;
                            if (dmg > 0) totalWaveDamage += dmg;
                        }
                    });

                    const allMatchedTiles = matches.flatMap(m => m.tiles);
                    const { damagedCount } = handleDamageObstacles(newBoard, allMatchedTiles);

                    if (damagedCount[ObstacleType.ICE]) {
                        audioManager.playSFX('match');
                        trackObjectiveProgress(GoalType.DESTROY, damagedCount[ObstacleType.ICE], ObstacleType.ICE);
                    }
                    if (damagedCount[ObstacleType.BOX]) {
                        audioManager.playSFX('match');
                        trackObjectiveProgress(GoalType.DESTROY, damagedCount[ObstacleType.BOX], ObstacleType.BOX);
                    }

                    setBoard(newBoard);
                    currentBoard = newBoard;

                    if (!isBossLevel && totalScoreGain > 0) {
                        const comboBonus = (comboCount > 1) ? (comboCount * 100) : 0;
                        setScore(prev => prev + totalScoreGain + comboBonus);
                    }

                    await new Promise(r => setTimeout(r, 200));

                    if (isBossLevel && totalWaveDamage > 0) {
                        const comboBonus = comboCount > 1 ? (comboCount - 1) * 500 : 0;
                        applyBossDamage(totalWaveDamage + comboBonus);
                    }
                }

                if (!activityOccurred) {
                    // Only consider board stuck if there is at least one playable gem
                    const hasPlayableGem = currentBoard.some(row =>
                        row.some(t => t.type !== GemType.EMPTY && t.obstacle !== ObstacleType.BOX)
                    );

                    if (hasPlayableGem && !hasPossibleMove(currentBoard)) {
                        setIsStuck(true);
                        stable = true;
                        audioManager.playSFX('error');
                    } else {
                        stable = true;
                    }
                }
                await new Promise(r => setTimeout(r, 100));
            }
        } catch (error) {
            console.error("Game loop error:", error);
        } finally {
            setIsProcessing(false);
            isProcessingRef.current = false;
        }
    };

    // Manual Shuffle Handler
    const handleManualShuffle = async () => {
        if (!isStuck || isProcessingRef.current) return;
        
        setIsProcessing(true);
        isProcessingRef.current = true;
        setIsStuck(false);
        
        audioManager.playSFX('booster_activate');
        spawnFloatingText(window.innerWidth / 2, window.innerHeight / 2, 'Shuffling!', '#fff');
        
        let shuffledBoard = [...board];
        let shuffleAttempts = 0;
        let moveFound = false;

        do {
            shuffledBoard = shuffleBoard(shuffledBoard);
            if (hasPossibleMove(shuffledBoard)) {
                moveFound = true;
                break;
            }
            shuffleAttempts++;
        } while (shuffleAttempts < 20);

        if (!moveFound) {
            const levelIdToUse = isBossFightEvent ? BOSS_LEVEL_ID : (typeof levelId === 'string' ? parseInt(levelId) : levelId);
            shuffledBoard = createBoard(levelIdToUse);
        }

        setBoard(shuffledBoard);
        await new Promise(r => setTimeout(r, 600));
        
        setIsProcessing(false);
        isProcessingRef.current = false;
        
        runGameLoop(shuffledBoard, true);
    };

    // --- DEDICATED WIN EVENT EMITTER ---
    useEffect(() => {
        if (gameStatus === GameStatus.WON) {
            // Calculate stars again to be sure
            const stars = movesLeft >= levelConfig.moves * 0.5 ? 3 : movesLeft >= levelConfig.moves * 0.25 ? 2 : 1;
            
            console.log('Game Won! Emitting levelWon event.');
            missionEvents.emit('levelWon', { 
                levelId: typeof levelId === 'string' ? parseInt(levelId) : levelId, 
                score, 
                stars 
            });
        }
    }, [gameStatus]); // Only run when gameStatus changes (specifically to WON)

    // --- WIN/LOSS CHECK EFFECT ---
    useEffect(() => {
        if (gameStatus !== GameStatus.PLAYING) return;

        const allGoalsMet = levelConfig.goals.every((g, i) => {
            if (g.type === GoalType.SCORE) return score >= g.target;
            return goalsProgress[i] >= g.target;
        });

        if (allGoalsMet) {
            setGameStatus(GameStatus.WON);
            const stars = movesLeft >= levelConfig.moves * 0.5 ? 3 : movesLeft >= levelConfig.moves * 0.25 ? 2 : 1;

            if (isBossLevel) {
                handleBossFightComplete(true);
                return;
            } else {
                const baseXP = 50;
                setWinRewards({ xp: baseXP, gold: Math.floor(score * 0.1), stars });
                setShowWinPopup(true);
                audioManager.playSFX('level_complete');
                return;
            }
        }

        // Check loss condition
        if (movesLeft <= 0) {
            setGameStatus(GameStatus.LOST);
            if (isBossLevel) {
                handleBossFightComplete(false);
            } else {
                audioManager.playSFX('level_failed');
            }
        }
    }, [score, movesLeft, goalsProgress, gameStatus, isBossLevel, handleBossFightComplete]);

    // --- ULTIMATE ABILITY ---
    const handleUltimate = async () => {
        console.log('Ultimate button clicked');

        // Check if ultimate is ready and not processing
        if ((user.ultimateCharge || 0) < 100 || isProcessingRef.current) {
            console.log('Ultimate not ready or already processing. Charge:', user.ultimateCharge);
            return;
        }

        try {
            console.log('Activating ultimate ability');
            setIsProcessing(true);
            isProcessingRef.current = true;

            const ultType = user.selectedUltimate || UltimateType.MISSILE;

            // Play unique sound based on ultimate type
            switch (ultType) {
                case UltimateType.MISSILE:
                    audioManager.playSFX('rocket_launch');
                    break;
                case UltimateType.MACHINE_GUN:
                    audioManager.playSFX('machine_gun_fire');
                    break;
                case UltimateType.LASER:
                    audioManager.playSFX('laser_beam');
                    break;
                case UltimateType.ORB:
                    audioManager.playSFX('orb_explosion');
                    break;
                default:
                    audioManager.playSFX('ultimate_activate');
            }

            // Execute ultimate ability with animations
            await executeUltimateAbility(ultType);

            // Apply ultimate effect based on game mode
            if (isBossLevel) {
                // Deal 2000 damage in boss fights
                console.log('Dealing 2000 damage to boss');
                applyBossDamage(2000);
            } else {
                // Add score in normal levels
                const scoreGain = 1500;
                console.log(`Adding ${scoreGain} score in normal level`);
                setScore(prev => prev + scoreGain);
                missionEvents.emit('pointsGained', { amount: scoreGain });
            }

            // Reset charge after use
            console.log('Resetting ultimate charge to 0%');
            onUpdateCharge(0);

        } catch (error) {
            console.error('Error activating ultimate:', error);
        } finally {
            console.log('Ultimate ability processing complete');
            setIsProcessing(false);
            isProcessingRef.current = false;
        }
    };

    // Execute ultimate ability with professional animations
    const executeUltimateAbility = async (ultType: UltimateType) => {
        switch (ultType) {
            case UltimateType.MISSILE:
                await executeMissileUltimate();
                break;
            case UltimateType.MACHINE_GUN:
                await executeMachineGunUltimate();
                break;
            case UltimateType.LASER:
                await executeLaserUltimate();
                break;
            case UltimateType.ORB:
                await executeOrbUltimate();
                break;
            default:
                await executeMissileUltimate();
        }
    };

    // Missile Ultimate - Multiple rockets
    const executeMissileUltimate = async () => {
        const targets: { r: number, c: number }[] = [];
        const allGemCoords: { r: number, c: number }[] = [];

        // Collect all gem positions
        board.forEach((row, r) => row.forEach((t, c) => {
            if (t.type !== GemType.EMPTY) allGemCoords.push({ r, c });
        }));

        // Select 20 random targets
        allGemCoords.sort(() => Math.random() - 0.5);
        targets.push(...allGemCoords.slice(0, 20));

        // Launch missiles
        setActiveMissiles([]);

        // Play main rocket sound
        audioManager.playSFX('rockets');
        await new Promise(r => setTimeout(r, 200));

        // Launch missiles loop
        for (let i = 0; i < targets.length; i++) {
            const t = targets[i];
            const edgeStartX = i % 2 === 0 ? 0 : window.innerWidth;
            const edgeStartY = i % 3 === 0 ? 0 : window.innerHeight;

            setActiveMissiles(prev => [...prev, {
                id: Date.now() + i,
                targetR: t.r,
                targetC: t.c,
                startX: edgeStartX,
                startY: edgeStartY,
                type: 'MISSILE'
            }]);

            // Stagger
            await new Promise(r => setTimeout(r, 50));
        }

        // Wait for impact
        await new Promise(r => setTimeout(r, 600));

        // Explosion Effects
        setScreenShake(true);

        // Destroy Gems
        const newBoard = board.map(row => row.map(t => ({ ...t })));
        let destroyedCount = 0;
        const gemCounts: Partial<Record<GemType, number>> = {};
        const obstacleCounts: Partial<Record<ObstacleType, number>> = {};

        targets.forEach(t => {
            const tile = newBoard[t.r][t.c];
            if (tile.type !== GemType.EMPTY) {
                // Track gem color for COLLECT goals
                gemCounts[tile.type] = (gemCounts[tile.type] || 0) + 1;

                // Track obstacle destruction for DESTROY goals
                if (tile.obstacle && tile.obstacle !== ObstacleType.NONE) {
                    obstacleCounts[tile.obstacle] = (obstacleCounts[tile.obstacle] || 0) + 1;
                }

                newBoard[t.r][t.c] = {
                    ...tile,
                    type: GemType.EMPTY,
                    powerUp: undefined,
                    obstacle: ObstacleType.NONE,
                    isMatched: true
                };
                destroyedCount++;
            }
        });

        // Board Update
        setBoard(newBoard);
        setActiveMissiles([]);

        // Apply objective progress from destroyed tiles (Ultimate should count towards goals)
        Object.entries(gemCounts).forEach(([color, count]) => {
            trackObjectiveProgress(GoalType.COLLECT, count as number, color as GemType);
        });
        Object.entries(obstacleCounts).forEach(([obs, count]) => {
            trackObjectiveProgress(GoalType.DESTROY, count as number, obs as ObstacleType);
        });

        // Scoring/Damage
        if (destroyedCount > 0) {
            const damage = destroyedCount * 100;
            if (isBossLevel) {
                applyBossDamage(damage);
            } else {
                setScore(prev => prev + damage);
            }
        }

        await new Promise(r => setTimeout(r, 300));
        setScreenShake(false);
        isProcessingRef.current = false;
        runGameLoop(newBoard, false);
    };

    // Machine Gun Ultimate
    const executeMachineGunUltimate = async () => {
        const targets: { r: number, c: number }[] = [];
        const allGemCoords: { r: number, c: number }[] = [];

        board.forEach((row, r) => row.forEach((t, c) => {
            if (t.type !== GemType.EMPTY) allGemCoords.push({ r, c });
        }));

        allGemCoords.sort(() => Math.random() - 0.5);
        targets.push(...allGemCoords.slice(0, 20));

        setActiveMissiles([]);
        audioManager.playSFX('machinegun');

        setScreenShake(true);
        for (let i = 0; i < targets.length; i++) {
            const t = targets[i];
            const btnRect = ultButtonRef.current?.getBoundingClientRect();
            const startX = btnRect ? btnRect.left + (btnRect.width / 2) : window.innerWidth / 2;
            const startY = btnRect ? btnRect.top : window.innerHeight - 100;

            setActiveMissiles(prev => [...prev, {
                id: Date.now() + i,
                targetR: t.r,
                targetC: t.c,
                startX: startX + (Math.random() - 0.5) * 100,
                startY: startY,
                type: 'BULLET'
            }]);

            await new Promise(r => setTimeout(r, 50));
        }

        await new Promise(r => setTimeout(r, 400));
        setActiveMissiles([]);
        setScreenShake(false);

        // Destruction Logic
        const newBoard = board.map(row => row.map(t => ({ ...t })));
        let destroyedCount = 0;
        const gemCounts: Partial<Record<GemType, number>> = {};
        const obstacleCounts: Partial<Record<ObstacleType, number>> = {};

        targets.forEach(t => {
            const tile = newBoard[t.r][t.c];
            if (tile.type !== GemType.EMPTY) {
                gemCounts[tile.type] = (gemCounts[tile.type] || 0) + 1;
                if (tile.obstacle && tile.obstacle !== ObstacleType.NONE) {
                    obstacleCounts[tile.obstacle] = (obstacleCounts[tile.obstacle] || 0) + 1;
                }

                newBoard[t.r][t.c] = { ...tile, type: GemType.EMPTY, powerUp: undefined, obstacle: ObstacleType.NONE, isMatched: true };
                destroyedCount++;
            }
        });
        setBoard(newBoard);
        Object.entries(gemCounts).forEach(([color, count]) => {
            trackObjectiveProgress(GoalType.COLLECT, count as number, color as GemType);
        });
        Object.entries(obstacleCounts).forEach(([obs, count]) => {
            trackObjectiveProgress(GoalType.DESTROY, count as number, obs as ObstacleType);
        });
        if (destroyedCount > 0) {
            const damage = destroyedCount * 100;
            if (isBossLevel) applyBossDamage(damage);
            else setScore(prev => prev + damage);
        }
        await new Promise(r => setTimeout(r, 200));
        isProcessingRef.current = false;
        runGameLoop(newBoard, false);
    };

    // Laser Ultimate
    const executeLaserUltimate = async () => {
        const targets: { r: number, c: number }[] = [];
        const midRow = Math.floor(GRID_ROWS / 2);
        const midCol = Math.floor(GRID_COLS / 2);

        for (let c = 0; c < GRID_COLS; c++) targets.push({ r: midRow, c });
        for (let r = 0; r < GRID_ROWS; r++) targets.push({ r, c: midCol });

        const uniqueTargets = Array.from(new Map(targets.map(t => [`${t.r}-${t.c}`, t])).values()).slice(0, 20);

        setLaserAnim(uniqueTargets);
        audioManager.playSFX('laser');
        setScreenShake(true);

        await new Promise(r => setTimeout(r, 1000)); // Combined charge+fire time

        setLaserAnim(null);
        setScreenShake(false);

        // Destruction Logic
        const newBoard = board.map(row => row.map(t => ({ ...t })));
        let destroyedCount = 0;
        const gemCounts: Partial<Record<GemType, number>> = {};
        const obstacleCounts: Partial<Record<ObstacleType, number>> = {};

        uniqueTargets.forEach(t => {
            const tile = newBoard[t.r][t.c];
            if (tile.type !== GemType.EMPTY) {
                gemCounts[tile.type] = (gemCounts[tile.type] || 0) + 1;
                if (tile.obstacle && tile.obstacle !== ObstacleType.NONE) {
                    obstacleCounts[tile.obstacle] = (obstacleCounts[tile.obstacle] || 0) + 1;
                }

                newBoard[t.r][t.c] = { ...tile, type: GemType.EMPTY, powerUp: undefined, obstacle: ObstacleType.NONE, isMatched: true };
                destroyedCount++;
            }
        });
        setBoard(newBoard);
        Object.entries(gemCounts).forEach(([color, count]) => {
            trackObjectiveProgress(GoalType.COLLECT, count as number, color as GemType);
        });
        Object.entries(obstacleCounts).forEach(([obs, count]) => {
            trackObjectiveProgress(GoalType.DESTROY, count as number, obs as ObstacleType);
        });
        if (destroyedCount > 0) {
            const damage = destroyedCount * 100;
            if (isBossLevel) applyBossDamage(damage);
            else setScore(prev => prev + damage);
        }
        await new Promise(r => setTimeout(r, 200));
        isProcessingRef.current = false;
        runGameLoop(newBoard, false);
    };

    // Orb Ultimate
    const executeOrbUltimate = async () => {
        const centerR = Math.floor(GRID_ROWS / 2);
        const centerC = Math.floor(GRID_COLS / 2);

        // Select 20 random targets for Orb
        const targets: { r: number, c: number }[] = [];
        const allGemCoords: { r: number, c: number }[] = [];
        board.forEach((row, r) => row.forEach((t, c) => {
            if (t.type !== GemType.EMPTY) allGemCoords.push({ r, c });
        }));
        allGemCoords.sort(() => Math.random() - 0.5);
        targets.push(...allGemCoords.slice(0, 20));

        setOrbAnim({ r: centerR, c: centerC });
        audioManager.playSFX('orb');

        // Animation wait
        await new Promise(r => setTimeout(r, 1500));

        setScreenShake(true);
        // explosion happens at end of sound typically

        setOrbAnim(null);
        setScreenShake(false);

        // Destruction Logic
        const newBoard = board.map(row => row.map(t => ({ ...t })));
        let destroyedCount = 0;
        targets.forEach(t => {
            if (newBoard[t.r][t.c].type !== GemType.EMPTY) {
                newBoard[t.r][t.c] = { ...newBoard[t.r][t.c], type: GemType.EMPTY, powerUp: undefined, obstacle: ObstacleType.NONE, isMatched: true };
                destroyedCount++;
            }
        });
        setBoard(newBoard);
        if (destroyedCount > 0) {
            const damage = destroyedCount * 100;
            if (isBossLevel) applyBossDamage(damage);
            else setScore(prev => prev + damage);
        }
        await new Promise(r => setTimeout(r, 200));
        isProcessingRef.current = false;
        runGameLoop(newBoard, false);
    };

    // --- HELPER FUNCTIONS ---

    const handleShuffle = async () => {
        if ((user.inventory[PowerUpType.SHUFFLE] || 0) <= 0 || isProcessingRef.current) return;

        if (usePowerUp(PowerUpType.SHUFFLE)) {
            setIsProcessing(true);
            isProcessingRef.current = true;
            audioManager.playSFX('booster_activate'); // Generic sound if shuffle specific not available
            spawnFloatingText(window.innerWidth / 2, window.innerHeight / 2, 'Shuffling!', '#fff');
            
            // Shuffle logic
            const newBoard = shuffleBoard(board);
            setBoard(newBoard);
            await new Promise(r => setTimeout(r, 600));
            
            setIsProcessing(false);
            isProcessingRef.current = false;
            
            // Check for matches after shuffle
            runGameLoop(newBoard, true);
        }
    };

    const triggerBoosterAt = async (boardState: Tile[][], r: number, c: number, type: PowerUpType, gemColor?: GemType): Promise<void> => {
        if (type !== PowerUpType.BOMB && type !== PowerUpType.ELECTRIC && type !== PowerUpType.COLOR_DRAIN && type !== PowerUpType.HAMMER) return;

        setIsProcessing(true);
        isProcessingRef.current = true;
        setActiveBoosterMode(null);

        // Track Booster Usage Objective
        trackObjectiveProgress(GoalType.USE_BOOSTER, 1);

        let temp = boardState.map(row => row.map(t => ({ ...t })));
        let destroyedCount = 0;

        // Helper function to handle obstacle destruction by boosters
        const destroyTileWithObstacle = (tile: Tile, rr: number, cc: number) => {
            let newTile = { ...tile };
            let obstacleDestroyed = false;
            
            // Handle obstacles first
            if (tile.obstacle !== ObstacleType.NONE) {
                const obstacleType = tile.obstacle;
                
                // BOX gets destroyed by boosters
                if (obstacleType === ObstacleType.BOX) {
                    newTile.obstacle = ObstacleType.NONE;
                    newTile.type = GemType.EMPTY; // Box occupied space, now empty
                    obstacleDestroyed = true;
                    trackObjectiveProgress(GoalType.DESTROY, 1, obstacleType);
                    return { tile: newTile, destroyed: true, obstacleDestroyed: true, obstacleType };
                }
                
                // ICE gets destroyed, revealing the gem
                if (obstacleType === ObstacleType.ICE) {
                    newTile.obstacle = ObstacleType.NONE;
                    obstacleDestroyed = true;
                    trackObjectiveProgress(GoalType.DESTROY, 1, obstacleType);
                    
                    // If the gem inside is also destroyed (e.g. by bomb/rocket direct hit), handle it
                    // Usually Ice protects the gem once? Or does Booster destroy both?
                    // Prompt: "use explosion ... to unfreeze". Usually unfreezing leaves the gem.
                    // But if it's a massive explosion, maybe it destroys the gem too?
                    // Let's say it destroys the Ice, and if it's a direct hit, we *might* destroy the gem too in the next pass?
                    // For simplicity: Booster destroys Ice, Gem remains. 
                    // EXCEPT if it's a Color Bomb match or something specific.
                    // Standard logic: Booster hit -> Ice breaks -> Gem remains.
                    // BUT the `triggerBoosterAt` logic often marks things for destruction. 
                    // If we return `destroyed: true`, the loop counts it and might clear it?
                    // `triggerBoosterAt` logic: `temp[rr][cc] = result.tile; if (result.destroyed) destroyedCount++;`
                    // If `destroyed` is true, it means "Something was cleared".
                    // But if gem remains, `type` is NOT EMPTY.
                    // If we want gem to remain, we should return `destroyed: false` (as in "Gem not destroyed") BUT we want to count obstacle destruction.
                    // `destroyedCount` is used for score.
                    // Let's return `destroyed: true` if we broke the obstacle, but keep `newTile.type` as the gem color.
                    
                    return { tile: newTile, destroyed: true, obstacleDestroyed: true, obstacleType };
                }
                
                return { tile: newTile, destroyed: false, obstacleDestroyed: false, obstacleType: null };
            }
            
            // No obstacle, destroy the gem
            if (tile.type !== GemType.EMPTY) {
                trackObjectiveProgress(GoalType.COLLECT, 1, tile.type);
                newTile.type = GemType.EMPTY;
                newTile.powerUp = undefined;
                newTile.obstacle = ObstacleType.NONE;
                newTile.isMatched = true;
                return { tile: newTile, destroyed: true, obstacleDestroyed: false, obstacleType: null };
            }
            
            return { tile: newTile, destroyed: false, obstacleDestroyed: false, obstacleType: null };
        };

        if (type === PowerUpType.BOMB) {
            audioManager.playSFX('bomb');
            // 3x3 Explosion
            for (let rr = r - 1; rr <= r + 1; rr++) {
                for (let cc = c - 1; cc <= c + 1; cc++) {
                    if (rr >= 0 && rr < GRID_ROWS && cc >= 0 && cc < GRID_COLS) {
                        const result = destroyTileWithObstacle(temp[rr][cc], rr, cc);
                        temp[rr][cc] = result.tile;
                        if (result.destroyed) destroyedCount++;
                    }
                }
            }
            setBombAnim({ r, c });
            setBombAnim({ r, c });
            triggerScreenShake(3);
            spawnParticles((c * 45) + (window.innerWidth / 2) - (GRID_COLS * 22.5), (r * 45) + 150, '#ef4444', 20);
        } else if (type === PowerUpType.HAMMER) {
            audioManager.playSFX('match'); // Hammer sound
            const result = destroyTileWithObstacle(temp[r][c], r, c);
            temp[r][c] = result.tile;
            if (result.destroyed) destroyedCount++;
            
            spawnParticles((c * 45) + (window.innerWidth / 2) - (GRID_COLS * 22.5), (r * 45) + 150, '#cccccc', 15);
            triggerScreenShake(1);
        } else if (type === PowerUpType.ELECTRIC) {
            audioManager.playSFX('lightning');
            // Row & Column
            for (let i = 0; i < GRID_COLS; i++) { // Row
                const result = destroyTileWithObstacle(temp[r][i], r, i);
                temp[r][i] = result.tile;
                if (result.destroyed) destroyedCount++;
            }
            for (let i = 0; i < GRID_ROWS; i++) { // Column
                const result = destroyTileWithObstacle(temp[i][c], i, c);
                temp[i][c] = result.tile;
                if (result.destroyed) destroyedCount++;
            }
            setElectricAnim({ r, c });
            setElectricAnim({ r, c });
            triggerScreenShake(2);
            spawnParticles((c * 45) + (window.innerWidth / 2) - (GRID_COLS * 22.5), (r * 45) + 150, '#fbbf24', 20);
        } else if (type === PowerUpType.COLOR_DRAIN) {
            const targetColor = gemColor || temp[r][c].type;
            if (targetColor !== GemType.EMPTY) {
                setColorAnim(true);
                audioManager.playSFX('colorbomb');
                await new Promise(res => setTimeout(res, 200));
                // audioManager.playColorBombSuck();
                await new Promise(res => setTimeout(res, 400));

                // Destroy ALL gems of that color
                for (let rr = 0; rr < GRID_ROWS; rr++) {
                    for (let cc = 0; cc < GRID_COLS; cc++) {
                        if (temp[rr][cc].type === targetColor) {
                            destroyedCount++;
                            trackObjectiveProgress(GoalType.COLLECT, 1, temp[rr][cc].type);
                            temp[rr][cc] = {
                                ...temp[rr][cc],
                                type: GemType.EMPTY,
                                powerUp: undefined,
                                obstacle: ObstacleType.NONE,
                                isMatched: true
                            };
                        }
                    }
                }

                // Remove the Color Bomb itself after the sweep
                const originTile = temp[r][c];
                if (originTile.type !== GemType.EMPTY || originTile.powerUp === PowerUpType.COLOR_DRAIN) {
                    destroyedCount++;
                    // Don't count the color bomb itself as a collected gem usually, but if it has a color (rare), maybe? 
                    // Usually Color Bombs are special. Let's just destroy it.
                    temp[r][c] = {
                        ...originTile,
                        type: GemType.EMPTY,
                        powerUp: undefined,
                        obstacle: ObstacleType.NONE,
                        isMatched: true,
                    };
                }

                if (destroyedCount > 0) {
                    trackObjectiveProgress(GoalType.MATCH_TOTAL, destroyedCount);
                }

                setScreenShake(true);
                audioManager.playSFX('booster_activate');
            }
        }

        if (!isBossLevel && destroyedCount > 0) {
            setScore(prev => prev + destroyedCount * 60); // Boosters give 60 per gem
        }

        if (isBossLevel) {
            let d = 0;
            if (type === PowerUpType.BOMB) d = DAMAGE_VALUES.BOOSTER;
            else if (type === PowerUpType.ELECTRIC) d = DAMAGE_VALUES.BOOSTER;
            else if (type === PowerUpType.COLOR_DRAIN) d = DAMAGE_VALUES.BOOSTER;
            else if (type === PowerUpType.HAMMER) d = 300; // Less damage for hammer
            applyBossDamage(d);
        }

        setBoard(temp);

        await new Promise(res => setTimeout(res, 600));

        setElectricAnim(null);
        setBombAnim(null);
        setColorAnim(false);
        setScreenShake(false);

        isProcessingRef.current = false;
        runGameLoop(temp, false);
    };

    const handleTileClick = async (r: number, c: number) => {
        if (isProcessingRef.current || gameStatus !== GameStatus.PLAYING || showWinPopup) return;

        // 1. INVENTORY BOOSTER ACTIVATION (Click Mode)
        if (activeBoosterMode) {
            if (usePowerUp(activeBoosterMode)) {
                triggerBoosterAt(board, r, c, activeBoosterMode, board[r][c].type);
            } else {
                setActiveBoosterMode(null);
            }
            return;
        }

        // 2. TILE SELECTION & SWAP
        if (!selectedTile) {
            setSelectedTile({ r, c });
            audioManager.playSFX('click');
            return;
        }

        const { r: r1, c: c1 } = selectedTile;
        if (r === r1 && c === c1) { setSelectedTile(null); return; }

        const dist = Math.abs(r - r1) + Math.abs(c - c1);
        if (dist === 1) {
            setSelectedTile(null);

            const t1 = board[r1][c1];
            const t2 = board[r][c];
            const hasPower1 = !!t1.powerUp;
            const hasPower2 = !!t2.powerUp;

            if (hasPower1 && hasPower2) {
                let temp = board.map(row => row.map(t => ({ ...t })));
                temp[r1][c1].isSwapping = true;
                temp[r][c].isSwapping = true;
                setBoard(temp);
                await new Promise(res => setTimeout(res, 200));

                const p1 = t1.powerUp!;
                const p2 = t2.powerUp!;

                temp = board.map(row => row.map(t => ({ ...t })));

                const minR = Math.min(r1, r);
                const maxR = Math.max(r1, r);
                const minC = Math.min(c1, c);
                const maxC = Math.max(c1, c);

                let destroyedCount = 0;

                const wipeTile = (rr: number, cc: number) => {
                    const tile = temp[rr][cc];
                    if (tile.type !== GemType.EMPTY) {
                        destroyedCount++;
                        temp[rr][cc] = {
                            ...tile,
                            type: GemType.EMPTY,
                            powerUp: undefined,
                            obstacle: ObstacleType.NONE,
                            isMatched: true
                        };
                    }
                };

                const fullBoardWipe = () => {
                    for (let rr = 0; rr < GRID_ROWS; rr++) {
                        for (let cc = 0; cc < GRID_COLS; cc++) {
                            wipeTile(rr, cc);
                        }
                    }
                };

                const applyRowsCols = (rows: number[], cols: number[]) => {
                    rows.forEach(rr => {
                        if (rr >= 0 && rr < GRID_ROWS) {
                            for (let cc = 0; cc < GRID_COLS; cc++) wipeTile(rr, cc);
                        }
                    });
                    cols.forEach(cc => {
                        if (cc >= 0 && cc < GRID_COLS) {
                            for (let rr = 0; rr < GRID_ROWS; rr++) wipeTile(rr, cc);
                        }
                    });
                };

                const isBomb = (p: PowerUpType) => p === PowerUpType.BOMB;
                const isElectric = (p: PowerUpType) => p === PowerUpType.ELECTRIC;
                const isColor = (p: PowerUpType) => p === PowerUpType.COLOR_DRAIN;

                if (isBomb(p1) && isBomb(p2)) {
                    audioManager.playSFX('combo');
                    setScreenShake(true);
                    const centerR = Math.floor((minR + maxR) / 2);
                    const centerC = Math.floor((minC + maxC) / 2);
                    for (let rr = centerR - 2; rr <= centerR + 2; rr++) {
                        for (let cc = centerC - 2; cc <= centerC + 2; cc++) {
                            if (rr >= 0 && rr < GRID_ROWS && cc >= 0 && cc < GRID_COLS) wipeTile(rr, cc);
                        }
                    }
                    setBombAnim({ r: centerR, c: centerC });
                } else if ((isBomb(p1) && isElectric(p2)) || (isElectric(p1) && isBomb(p2))) {
                    audioManager.playSFX('combo');
                    setScreenShake(true);
                    const rows = [r1, r, Math.floor((r1 + r) / 2)];
                    const cols = [c1, c, Math.floor((c1 + c) / 2)];
                    applyRowsCols(rows, cols);
                    setElectricAnim({ r: Math.floor((r1 + r) / 2), c: Math.floor((c1 + c) / 2) });
                } else if ((isBomb(p1) && isColor(p2)) || (isColor(p1) && isBomb(p2))) {
                    audioManager.playSFX('combo');
                    audioManager.playSFX('match_big');
                    setScreenShake(true);
                    fullBoardWipe();
                    setBombAnim({ r: Math.floor(GRID_ROWS / 2), c: Math.floor(GRID_COLS / 2) });
                } else if (isElectric(p1) && isElectric(p2)) {
                    audioManager.playSFX('combo');
                    setScreenShake(true);
                    const baseRows = [r1, r];
                    const baseCols = [c1, c];
                    const extraRow = r1 + 1 < GRID_ROWS ? r1 + 1 : r1 - 1;
                    const extraCol = c1 + 1 < GRID_COLS ? c1 + 1 : c1 - 1;
                    applyRowsCols([...baseRows, extraRow], [...baseCols, extraCol]);
                    setElectricAnim({ r: Math.floor((r1 + r) / 2), c: Math.floor((c1 + c) / 2) });
                } else if ((isElectric(p1) && isColor(p2)) || (isColor(p1) && isElectric(p2))) {
                    // Color + Electric = BOARD WIPE
                    audioManager.playSFX('combo');
                    setScreenShake(true);
                    fullBoardWipe();
                    setColorAnim(true);
                } else if (isColor(p1) && isColor(p2)) {
                    audioManager.playSFX('combo');
                    audioManager.playSFX('match_big');
                    setScreenShake(true);
                    fullBoardWipe();
                    setColorAnim(true);
                }

                if (!isBossLevel && destroyedCount > 0) {
                    const comboBonus = Math.floor(destroyedCount * 10 * 1.5);
                    setScore(prev => prev + destroyedCount * 10 + comboBonus);
                }

                setBoard(temp);
                await new Promise(res => setTimeout(res, 500));

                setBombAnim(null);
                setElectricAnim(null);
                setColorAnim(false);
                setScreenShake(false);

                // Combo of two boosters triggered by a user swap counts as a move
                setMovesLeft(prev => Math.max(0, prev - 1));

                await runGameLoop(temp, true);
                return;
            }

            let temp = board.map(row => row.map(t => ({ ...t })));
            const dR = r - r1;
            const dC = c - c1;

            temp[r1][c1].isSwapping = true;
            temp[r1][c1].swapOffset = { x: dC * 100, y: dR * 100 };
            temp[r][c].isSwapping = true;
            temp[r][c].swapOffset = { x: -dC * 100, y: -dR * 100 };

            setBoard(temp);
            await new Promise(res => setTimeout(res, 250));

            const isPowerSwap = hasPower1 !== hasPower2;

            if (isPowerSwap) {
                const boosterTile = hasPower1 ? t1 : t2;
                const gemTile = hasPower1 ? t2 : t1;
                const boosterR = hasPower1 ? r1 : r;
                const boosterC = hasPower1 ? c1 : c;
                const targetR = hasPower1 ? r : r1;
                const targetC = hasPower1 ? c : c1;

                temp = board.map(row => row.map(t => ({ ...t })));
                const bt = { ...temp[boosterR][boosterC] };
                const gt = { ...temp[targetR][targetC] };
                temp[boosterR][boosterC] = { ...gt, x: boosterC, y: boosterR };
                temp[targetR][targetC] = { ...bt, x: targetC, y: targetR };

                setBoard(temp);

                // Swapping a booster with a gem is a user move
                setMovesLeft(prev => Math.max(0, prev - 1));

                await triggerBoosterAt(temp, targetR, targetC, boosterTile.powerUp!, gemTile.type);
            } else {
                const canSwap = isValidSwap(board, r1, c1, r, c);

                if (canSwap) {
                    temp = board.map(row => row.map(t => ({ ...t })));

                    const t1c = { ...temp[r1][c1] };
                    const t2c = { ...temp[r][c] };

                    temp[r1][c1] = { ...t2c, x: c1, y: r1, isSwapping: false, swapOffset: undefined };
                    temp[r][c] = { ...t1c, x: c, y: r, isSwapping: false, swapOffset: undefined };

                    setBoard(temp);

                    // Successful gem swap that creates a match consumes a move
                    setMovesLeft(prev => Math.max(0, prev - 1));

                    await runGameLoop(temp, true);
                } else {
                    temp = board.map(row => row.map(t => ({ ...t })));
                    temp[r1][c1].swapOffset = { x: 0, y: 0 };
                    temp[r][c].swapOffset = { x: 0, y: 0 };
                    setBoard(temp);
                    await new Promise(res => setTimeout(res, 250));

                    temp = board.map(row => row.map(t => ({ ...t, isSwapping: false, swapOffset: undefined, isInvalidSwap: true })));
                    setBoard(temp);
                    await new Promise(res => setTimeout(res, 300));

                    temp = board.map(row => row.map(t => ({ ...t, isInvalidSwap: false })));
                    setBoard(temp);
                }
            }
        } else {
            setSelectedTile({ r, c });
            audioManager.playSFX('click');
        }
    };

    // Goal Label Helper
    // Removed duplicate getGoalLabel function
    // const getGoalLabel = (goal: any) => { ... } already defined at top of file

    // Check Game Over
    useEffect(() => {
        if (gameStatus !== GameStatus.PLAYING) return;

        if (isBossLevel) {
            if (bossHp <= 0) {
                setGameStatus(GameStatus.WON);
                handleBossFightComplete(true);
            } else if (movesLeft <= 0 && !isProcessing) {
                setGameStatus(GameStatus.OUT_OF_MOVES);
                handleBossFightComplete(false);
            }
        } else {
            // Check if ALL goals are met
            const allGoalsComplete = levelConfig.goals.every((g, i) => {
                const current = g.type === GoalType.SCORE ? score : goalsProgress[i];
                return current >= g.target;
            });

            if (allGoalsComplete) {
                setGameStatus(GameStatus.WON);
                audioManager.playSFX('match_big');
            } else if (movesLeft <= 0 && !isProcessing) {
                setGameStatus(GameStatus.OUT_OF_MOVES);
                audioManager.playSFX('error');
            }
        }
    }, [score, movesLeft, isProcessing, bossHp, isBossLevel, handleBossFightComplete, goalsProgress, levelConfig.goals]);

    return (
        <div className={`flex-1 flex flex-col items-center relative py-2 h-full ${screenShake ? 'screen-shake' : ''}`}>
            {/* Boss Fight Event Banner */}
            {isBossLevel && (
                <div className="boss-fight-banner">
                    ⚔️ Boss Fight Weekly! Challenge the Ancient Titan!
                </div>
            )}
            <style>{`
                @keyframes slideFromRight { from { transform: translateX(100%); } to { transform: translateX(0); } }
                @keyframes slideFromLeft { from { transform: translateX(-100%); } to { transform: translateX(0); } }
                @keyframes pulse {
                    0% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                    100% { background-position: 0% 50%; }
                }
                
                /* Ultimate Ability Animations */
                @keyframes missileLaunch {
                    0% { transform: scale(0) rotate(0deg); opacity: 0; }
                    50% { transform: scale(1.2) rotate(180deg); opacity: 1; }
                    100% { transform: scale(1) rotate(360deg); opacity: 1; }
                }
                
                @keyframes rocketTrail {
                    0% { opacity: 0; transform: scaleX(0); }
                    50% { opacity: 1; transform: scaleX(1); }
                    100% { opacity: 0; transform: scaleX(1.5); }
                }
                
                @keyframes laserCharge {
                    0% { opacity: 0.3; transform: scaleY(0); }
                    50% { opacity: 0.8; transform: scaleY(1.2); }
                    100% { opacity: 1; transform: scaleY(1); }
                }
                
                @keyframes laserBeam {
                    0% { opacity: 0; transform: scaleX(0); }
                    20% { opacity: 1; transform: scaleX(1); }
                    80% { opacity: 1; transform: scaleX(1); }
                    100% { opacity: 0; transform: scaleX(1.5); }
                }
                
                @keyframes orbCharge {
                    0% { transform: scale(0); opacity: 0.3; }
                    50% { transform: scale(1.3); opacity: 0.8; }
                    100% { transform: scale(1); opacity: 1; }
                }
                
                @keyframes orbExplosion {
                    0% { transform: scale(1); opacity: 1; }
                    50% { transform: scale(2); opacity: 0.5; }
                    100% { transform: scale(3); opacity: 0; }
                }
                
                @keyframes matchPop {
                    0% { transform: scale(1); opacity: 1; }
                    50% { transform: scale(1.3); opacity: 0.8; }
                    100% { transform: scale(0); opacity: 0; }
                }
                
                @keyframes obstacleCrumble {
                    0% { transform: translate(0, 0) rotate(0deg); opacity: 1; }
                    25% { transform: translate(-2px, 2px) rotate(-5deg); }
                    50% { transform: translate(2px, -2px) rotate(5deg); opacity: 0.7; }
                    75% { transform: translate(-2px, -2px) rotate(-5deg); opacity: 0.4; }
                    100% { transform: scale(0) rotate(0deg); opacity: 0; }
                }
                
                @keyframes powerUpSpawn {
                    0% { transform: scale(0) rotate(-180deg); opacity: 0; }
                    60% { transform: scale(1.2) rotate(10deg); opacity: 1; }
                    100% { transform: scale(1) rotate(0deg); opacity: 1; }
                }

                @keyframes bombExplode {
                    0% { transform: scale(1); filter: brightness(1); }
                    50% { transform: scale(1.5); filter: brightness(2); }
                    100% { transform: scale(2); opacity: 0; }
                }

                .match-anim {
                    animation: matchPop 0.3s ease-out forwards;
                }
                
                .obstacle-anim {
                    animation: obstacleCrumble 0.4s ease-in forwards;
                }

                .powerup-spawn-anim {
                    animation: powerUpSpawn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
                }

                @keyframes screenShake {
                    0%, 100% { transform: translate(0, 0); }
                    10% { transform: translate(-5px, -5px); }
                    20% { transform: translate(5px, -5px); }
                    30% { transform: translate(-5px, 5px); }
                    40% { transform: translate(5px, 5px); }
                    50% { transform: translate(-3px, -3px); }
                    60% { transform: translate(3px, -3px); }
                    70% { transform: translate(-3px, 3px); }
                    80% { transform: translate(3px, 3px); }
                    90% { transform: translate(-1px, -1px); }
                }
                
                @keyframes ultimateGlow {
                    0% { box-shadow: 0 0 5px rgba(255, 215, 0, 0.5); }
                    50% { box-shadow: 0 0 20px rgba(255, 215, 0, 0.8), 0 0 40px rgba(255, 215, 0, 0.4); }
                    100% { box-shadow: 0 0 5px rgba(255, 215, 0, 0.5); }
                }
                
                .ultimate-ready {
                    animation: ultimateGlow 2s infinite;
                }
                
                .screen-shake {
                    animation: screenShake 0.5s;
                }
                
                @keyframes objectivePulse {
                    0% { transform: scale(1); opacity: 1; }
                    50% { transform: scale(1.05); opacity: 0.9; }
                    100% { transform: scale(1); opacity: 1; }
                }
                
                .objective-pulse {
                    animation: objectivePulse 0.25s ease-out;
                }
                @keyframes softBounce {
                    0% { transform: translateY(-20px); opacity: 1; }
                    60% { transform: translateY(4px); }
                    80% { transform: translateY(-2px); }
                    100% { transform: translateY(0); }
                }
                @keyframes flameFlicker {
                    0%, 100% { opacity: 0.8; transform: scale(1) rotate(-2deg); }
                    25% { opacity: 1; transform: scale(1.1) rotate(1deg); }
                    50% { opacity: 0.9; transform: scale(0.95) rotate(-1deg); }
                    75% { opacity: 1; transform: scale(1.05) rotate(2deg); }
                }
                .bomb-frenzy-banner {
   background: linear-gradient(90deg, #ff4d4d, #ff9900);
   color: white;
   padding: 10px 20px;
   border-radius: 8px;
   font-size: 18px;
   font-weight: bold;
   text-align: center;
   margin-bottom: 12px;
}
                .board-flame-overlay {
   position: absolute;
   inset: 0;
   background: url('\/effects\/flame.gif');
   opacity: 0.15;
   pointer-events: none;
}
                .double-xp-banner {
   background: linear-gradient(90deg, #3b82f6, #06b6d4);
   color: white;
   padding: 10px 20px;
   border-radius: 8px;
   font-size: 18px;
   font-weight: bold;
   text-align: center;
   margin-bottom: 12px;
}
.color-rush-banner {
   background: linear-gradient(90deg, #10b981, #34d399);
   color: white;
   padding: 10px 20px;
   border-radius: 8px;
   font-size: 18px;
   font-weight: bold;
   text-align: center;
   margin-bottom: 12px;
}
                .event-banner {
   background: linear-gradient(90deg, #8b5cf6, #a855f7);
   color: white;
   padding: 10px 20px;
   border-radius: 8px;
   font-size: 18px;
   font-weight: bold;
   text-align: center;
   margin-bottom: 12px;
}
                .tile-fall-land {
                    animation: softBounce 0.18s ease-out forwards;
                }
                .bomb-frenzy-board {
                    position: relative;
                }
                .bomb-frenzy-board::before {
                    content: '';
                    position: absolute;
                    inset: -2px;
                    background: linear-gradient(45deg, #ff6b35, #f7931e, #ff6b35);
                    border-radius: 12px;
                    z-index: 1;
                    animation: flameFlicker 2s ease-in-out infinite;
                    opacity: 0.6;
                }
            `}</style>

            {/* --- ANIMATION OVERLAYS --- */}

            {/* 0. Global Effects Layer */}
            {/* Cinematic Overlay */}
            {isCinematicMode && (
                <div className="cinematic-overlay">
                    <div className="cinematic-spotlight"></div>
                </div>
            )}

            {/* Red Vignette for Damage */}
            {redVignette && <div className="damage-vignette"></div>}

            <div className="absolute inset-0 z-50 pointer-events-none">
                {floatingTexts.map(ft => (
                    <div
                        key={ft.id}
                        className="floating-text text-2xl"
                        style={{
                            left: ft.x,
                            top: ft.y,
                            color: ft.color
                        }}
                    >
                        {ft.text}
                    </div>
                ))}
            </div>

            {/* Ad Reward Toast */}
            {showAdRewardToast && adRewardDetails && (
                <AdRewardToast 
                    rewards={adRewardDetails.rewards}
                    isHappyHour={adRewardDetails.isHappyHour}
                    onClose={() => setShowAdRewardToast(false)}
                />
            )}

            {/* Lucky Bonus Modal */}
            {showLuckyBonusModal && (
                <LuckyBonusModal onClose={() => setShowLuckyBonusModal(false)} />
            )}

            {/* Win Popup */}
            {showWinPopup && (p => (
                <div
                    key={p.id}
                    style={{
                        position: 'absolute',
                        left: p.x,
                        top: p.y,
                        transform: `translate(-50%, -50%)`
                    }}
                >
                    <div className="w-64 h-64 rounded-full bg-purple-600/40 animate-ping blur-xl"></div>
                    <div className="absolute w-32 h-32 rounded-full bg-white animate-pulse blur-md"></div>
                </div>
            ))}

            {/* Particles */}
            {particles.map(p => (
                <div
                    key={p.id}
                    style={{
                        position: 'absolute',
                        left: p.x,
                        top: p.y,
                        width: '8px',
                        height: '8px',
                        backgroundColor: p.color,
                        borderRadius: '50%',
                        pointerEvents: 'none',
                        zIndex: 1001,
                        opacity: p.life,
                        transform: `scale(${p.life})`,
                        boxShadow: `0 0 5px ${p.color}`
                    }}
                />
            ))}

            {/* 1. Electric Beams */}
            {electricAnim && (
                <div className="absolute inset-0 z-50 pointer-events-none overflow-hidden rounded-xl w-[min(90vw,360px)] h-[min(90vw,360px)] top-[calc(50%-min(45vw,180px)+20px)] sm:top-auto">
                    {/* Horizontal Beam */}
                    <div
                        className="electric-beam-h"
                        style={{
                            top: `${electricAnim.r * 12.5}%`,
                            height: '12.5%'
                        }}
                    ></div>
                    {/* Vertical Beam */}
                    <div
                        className="electric-beam-v"
                        style={{
                            left: `${electricAnim.c * 12.5}%`,
                            width: '12.5%'
                        }}
                    ></div>
                    {/* Intersection Flash */}
                    <div
                        className="absolute bg-white rounded-full animate-ping z-50"
                        style={{
                            top: `${electricAnim.r * 12.5 + 4}%`,
                            left: `${electricAnim.c * 12.5 + 4}%`,
                            width: '4.5%',
                            height: '4.5%'
                        }}
                    ></div>
                </div>
            )}

            {/* 2. Bomb Shockwave */}
            {bombAnim && (
                <div className="absolute inset-0 z-50 pointer-events-none w-[min(90vw,360px)] h-[min(90vw,360px)] top-[calc(50%-min(45vw,180px)+20px)] sm:top-auto">
                    <div
                        className="bomb-shockwave"
                        style={{
                            top: `${bombAnim.r * 12.5 + 6.25}%`,
                            left: `${bombAnim.c * 12.5 + 6.25}%`,
                        }}
                    ></div>
                </div>
            )}

            {/* 3. Color Flash Overlay */}
            {colorAnim && (
                <div className="color-flash-overlay"></div>
            )}

            {/* 4. Laser Overlay */}
            {laserAnim && (
                <div className="absolute inset-0 z-50 pointer-events-none">
                    {laserAnim.map((t, i) => (
                        <div key={i} className="absolute bg-cyan-400/50 rounded-full animate-ping"
                            style={{
                                top: `${t.r * 12.5 + 6.25}%`,
                                left: `${t.c * 12.5 + 6.25}%`,
                                width: '10%', height: '10%',
                                transform: 'translate(-50%, -50%)'
                            }}
                        ></div>
                    ))}
                    <div className="absolute inset-0 bg-cyan-500/20 mix-blend-screen animate-pulse"></div>
                </div>
            )}

            {/* 5. Orb Overlay */}
            {orbAnim && (
                <div className="absolute inset-0 z-50 pointer-events-none flex items-center justify-center">
                    <div className="w-64 h-64 rounded-full bg-purple-600/40 animate-ping blur-xl"></div>
                    <div className="absolute w-32 h-32 rounded-full bg-white animate-pulse blur-md"></div>
                </div>
            )}

            {/* MANUAL SHUFFLE BUTTON (Only when stuck) */}
            {isStuck && (
                <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div className="flex flex-col items-center animate-bounce">
                        <div className="text-white text-2xl font-bold mb-4 drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]">No Moves Possible!</div>
                        <button
                            onClick={handleManualShuffle}
                            className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-400 hover:to-cyan-400 text-white font-bold py-4 px-8 rounded-full shadow-[0_0_20px_rgba(59,130,246,0.6)] transform hover:scale-105 transition-all border-4 border-white/20 flex items-center gap-3 text-xl"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            SHUFFLE BOARD
                        </button>
                    </div>
                </div>
            )}

            {/* --- UI --- */}
            <div className="w-full px-4 mb-2 flex justify-between items-start z-30">
                <button onClick={() => { audioManager.playSFX('click'); onPauseStateChange?.(true); onQuit(); }} className="bg-slate-700 p-2 rounded-full hover:bg-slate-600 text-white shadow-lg border border-slate-500">
                    <ChevronLeft size={24} />
                </button>
            </div>

            {/* BOSS HP BAR */}
            {isBossLevel && (
                <div className="w-full max-w-md px-4 mb-2 flex flex-col items-center relative z-20">
                    <div className="flex items-center gap-4 w-full mb-2 bg-slate-900/80 p-3 rounded-xl border-2 border-red-500/50 backdrop-blur-sm shadow-lg">
                        {/* Boss Avatar with Fallback */}
                        <div
                            className={`relative h-16 w-16 rounded-full border-2 border-red-500 overflow-hidden shadow-lg flex items-center justify-center bg-gradient-to-br from-red-900 to-gray-900 ${bossHitAnim ? 'animate-pulse brightness-150' : ''
                                }`}
                        >
                            <img
                                src={BOSS_IMAGE_URL}
                                alt="Boss"
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.style.display = 'none';
                                    const parent = target.parentElement;
                                    if (parent && !parent.querySelector('.boss-fallback')) {
                                        const fallback = document.createElement('div');
                                        fallback.className = 'boss-fallback absolute inset-0 flex items-center justify-center';
                                        fallback.innerHTML = `
                                            <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                            </svg>
                                        `;
                                        parent.appendChild(fallback);
                                    }
                                }}
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-70"></div>
                        </div>

                        {/* Boss Info */}
                        <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-center text-xs font-black text-red-300 mb-1 uppercase tracking-wider">
                                <span className="text-sm truncate">ANCIENT TITAN</span>
                                <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                                    <span className="text-yellow-400 whitespace-nowrap">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 inline mr-0.5" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                                        </svg>
                                        {movesLeft}
                                    </span>
                                    <span className="text-white/20">|</span>
                                    <span className="text-red-400 whitespace-nowrap">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 inline mr-0.5" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10a1 1 0 01-1.64 0l-7-10A1 1 0 012 7h5.5l-1.7-5.943a1 1 0 011.2-1.3l2.3.657z" clipRule="evenodd" />
                                        </svg>
                                        {getBossAttemptsRemaining(user)}
                                    </span>
                                </div>
                            </div>
                            <div className="h-4 bg-slate-800/80 rounded-full border border-red-900/80 overflow-hidden relative shadow-inner">
                                <div
                                    className="h-full bg-gradient-to-r from-red-500 to-red-600 rounded-full transition-all duration-300 ease-out shadow-[0_0_8px_rgba(239,68,68,0.7)]"
                                    style={{
                                        width: `${Math.max(0, Math.min(100, (bossHp / bossMaxHp) * 100))}%`,
                                        backgroundImage: 'linear-gradient(90deg, #ef4444, #dc2626, #ef4444)',
                                        backgroundSize: '200% 100%',
                                        animation: 'pulse 1.5s ease-in-out infinite'
                                    }}
                                >
                                    <div className="absolute inset-0 bg-gradient-to-r from-transparent to-white/20 mix-blend-overlay"></div>
                                </div>
                                <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white">
                                    {Math.ceil(bossHp)} / {bossMaxHp}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* BOSS FIGHT OBJECTIVES PANEL */}
            {isBossLevel && (
                <div className="w-[90%] max-w-sm bg-slate-800/90 border-2 border-red-600 rounded-xl p-3 mb-2 shadow-lg backdrop-blur-sm">
                    <h3 className="text-[10px] font-bold text-red-400 uppercase tracking-widest mb-2 text-center border-b border-red-700/50 pb-1">
                        Boss Fight Objective
                    </h3>
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between p-2 rounded-lg border bg-slate-900/50 border-red-700/50">
                            <div className="flex items-center gap-3">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 000 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                                </svg>
                                <span className="text-sm font-bold text-red-200">
                                    Defeat the Boss
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-mono font-bold text-red-400">
                                    {Math.ceil(bossHp).toLocaleString()}
                                </span>
                                <span className="text-xs text-slate-500 font-bold">/ {bossMaxHp.toLocaleString()}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* NEW TOP HUD (Compact Objectives + Moves) */}
            <div className="w-full max-w-5xl px-2 mb-2 flex justify-center items-start gap-3 z-30">
                {/* Objectives Mini Panel on the Left (non-boss levels only) */}
                {!isBossLevel && levelConfig.goals.length > 0 && (
                    <div className="hidden sm:block sticky top-24 self-start w-[220px] bg-slate-900/90 border border-slate-700/80 rounded-2xl px-2.5 py-2.5 shadow-xl backdrop-blur-md">
                        <div className="flex items-center justify-between mb-1.5 px-0.5">
                            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-300">Goals</span>
                            <span className="text-[10px] text-slate-400 font-medium">{levelConfig.goals.length}</span>
                        </div>
                        <div className="flex flex-col gap-1.5 pr-1">
                            {levelConfig.goals.map((goal, idx) => {
                                const current = goal.type === GoalType.SCORE ? score : goalsProgress[idx];
                                const isComplete = current >= goal.target;

                                return (
                                    <div
                                        key={idx}
                                        className={`relative flex items-start gap-1.5 rounded-xl border px-1.5 py-1 transition-all duration-200 text-[11px]
                                            ${isComplete
                                                ? 'border-emerald-500/70 bg-emerald-900/10'
                                                : 'border-slate-700/80 bg-slate-950/80 hover:bg-slate-900/80'}
                                        `}
                                    >
                                        {/* Icon */}
                                        <div
                                            className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center border flex-shrink-0 text-xs
                                                ${isComplete ? 'bg-emerald-500 border-emerald-300' : 'bg-slate-900 border-slate-700'}
                                                ${!isComplete && current > 0 ? 'objective-pulse' : ''}`}
                                        >
                                            {isComplete ? (
                                                <Check size={14} className="text-white" strokeWidth={3} />
                                            ) : (
                                                getGoalIcon(goal)
                                            )}
                                        </div>

                                        {/* Text */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-1">
                                                <span
                                                    className={`text-sm font-bold text-slate-100 leading-snug ${
                                                        isComplete ? 'text-emerald-200' : ''
                                                    }`}
                                                >
                                                    {getGoalLabel(goal)}
                                                </span>
                                                <span
                                                    className={`text-[10px] font-mono font-bold whitespace-nowrap leading-none ${
                                                        isComplete ? 'text-emerald-300' : 'text-blue-300'
                                                    }`}
                                                >
                                                    {goal.type === GoalType.SCORE
                                                        ? `${current >= 1000 ? (current / 1000).toFixed(1) + 'k' : current}/${
                                                              (goal.target / 1000).toFixed(1)
                                                          }k`
                                                        : `${current} / ${goal.target}`}
                                                </span>
                                            </div>
                                            <p className="mt-0.5 text-[9px] text-slate-400 leading-snug">
                                                {getGoalDescription(goal)}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Center column: Moves + Board + Boosters */}
                <div className="flex-1 flex flex-col items-center">
                    {!isBossLevel && (
                        <div className="w-full max-w-md mb-2">
                            <div className="relative bg-slate-900/90 backdrop-blur-md rounded-xl border border-slate-700 shadow-xl px-2 py-1.5 flex items-center justify-between overflow-hidden">
                                <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/5 to-transparent"></div>
                                <div className="relative flex items-center gap-2">
                                    <div className="bg-slate-800/90 px-2 py-1 rounded-lg border border-slate-600 min-w-[60px] flex flex-col items-center">
                                        <span className="text-[9px] text-slate-400 font-semibold uppercase tracking-wide leading-none mb-0.5">Moves</span>
                                        <span className={`text-xl font-extrabold leading-none ${movesLeft <= 5 ? 'text-red-500 animate-pulse' : 'text-white'}`}>
                                            {movesLeft}
                                        </span>
                                    </div>
                                    <div className="h-7 w-px bg-slate-700" />
                                    <div className="flex flex-col leading-tight">
                                        <span className="text-[11px] font-semibold text-slate-100">
                                            Level {typeof levelId === 'number' ? levelId : 'Event'}
                                        </span>
                                        <span className="text-[9px] text-slate-400">
                                            Complete all goals to win
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Tutorial panel for Level 1 */}
                    {!isBossLevel && typeof levelId === 'number' && levelId === 1 && (
                        <div className="w-full max-w-md mb-2 px-3 py-2 rounded-xl bg-slate-900/90 border border-indigo-500/60 shadow-lg text-[11px] text-slate-100 leading-relaxed">
                            <div className="flex items-center gap-2 mb-1">
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-indigo-600 text-white uppercase tracking-wide">Tutorial</span>
                                <span className="text-xs font-semibold text-slate-200">Basic gameplay tips</span>
                            </div>
                            <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-200">
                                <li>Swap two adjacent gems to switch their positions.</li>
                                <li>Match 3 or more identical gems in a row or column to clear them.</li>
                                <li>Match 4 or 5 gems to create powerful special boosters.</li>
                                <li>Finish all <span className="font-semibold">GOALS</span> before you run out of moves.</li>
                            </ul>
                        </div>
                    )}

                    {/* OLD MOVES & SCORE (Removed/Hidden) */}
                    <div className="hidden"></div>

                    {/* BOARD */}
                    <div
                        className={`grid gap-1 bg-slate-900/90 p-2 rounded-xl border-4 border-slate-800 shadow-2xl relative ${screenShake ? 'screen-shake' : ''
                            }`}
                        style={{
                            gridTemplateColumns: `repeat(${GRID_COLS}, minmax(0, 1fr))`,
                            width: 'min(90vw, 360px)',
                            height: 'min(90vw, 360px)',
                            cursor: activeBoosterMode ? 'crosshair' : 'default'
                        }}
                    >
                        {board.map((row, r) => row.map((tile, c) => {
                            const isTarget = missileTargets.some(t => t.r === r && t.c === c);
                            return (
                                <div key={`${r}-${c}`} className="relative w-full h-full bg-slate-800/50 rounded-md overflow-hidden">
                                    <div
                                        onClick={() => handleTileClick(r, c)}
                                        onDragOver={(e) => e.preventDefault()}
                                        onDrop={(e) => {
                                            e.preventDefault();
                                            const type = e.dataTransfer.getData('boosterType') as PowerUpType;
                                            if (type && user.inventory[type] > 0) {
                                                const success = usePowerUp(type);
                                                if (success) {
                                                    triggerBoosterAt(board, r, c, type, tile.type);
                                                }
                                            }
                                        }}
                                        className={`absolute inset-0 flex items-center justify-center transition-transform duration-200 bg-contain bg-center bg-no-repeat
                            ${selectedTile?.r === r && selectedTile?.c === c ? 'scale-110 z-10 brightness-125' : 'scale-100'}
                            ${tile.isFalling ? 'tile-fall-land' : ''}
                            ${tile.slideAnim === 'left' ? 'slide-from-right' : ''}
                            ${tile.isMatched ? 'match-anim' : ''}
                            ${tile.isCrumbling ? 'obstacle-anim' : ''}
                            ${tile.isPowerUpSpawning ? 'powerup-spawn-anim' : ''}
                            ${tile.slideAnim === 'right' ? 'slide-from-left' : ''}
                            ${tile.isMatched ? 'tile-match' : 'opacity-100'}
                            ${tile.isInvalidSwap ? 'shake-invalid' : ''}
                            ${colorAnim && tile.isMatched ? 'gem-glow' : ''}
                            ${isTarget ? 'missile-target-active' : ''}
                            cursor-pointer
                        `}
                                        style={{
                                            ...((tile.type !== GemType.EMPTY) ? GEM_STYLES[tile.type] : {}),
                                            transform: tile.swapOffset ? `translate(${tile.swapOffset.x}%, ${tile.swapOffset.y}%)` : undefined,
                                            zIndex: tile.isSwapping ? 20 : undefined,
                                            animationDelay: tile.isFalling ? `${(GRID_ROWS - 1 - r) * 0.05}s` : undefined
                                        }}
                                    >
                                        {tile.powerUp && (
                                            <img src={POWERUP_IMAGES[tile.powerUp]} className="w-3/4 h-3/4 object-contain z-10 animate-pulse" />
                                        )}
                                        {tile.obstacle !== ObstacleType.NONE && (
                                            <div
                                                className="absolute inset-0 flex items-center justify-center z-30 transition-all duration-300"
                                                style={{
                                                    ...OBSTACLE_STYLES[tile.obstacle],
                                                    opacity: tile.obstacle === ObstacleType.ICE ? 1 : 1
                                                }}
                                            >
                                                {tile.obstacle === ObstacleType.BOX && <Box className="w-8 h-8 text-[#3e2723] opacity-80" />}
                                                {tile.obstacle === ObstacleType.ICE && (
                                                    <div className="w-full h-full relative">
                                                        {/* Ice Cracks based on HP */}
                                                        {tile.layerHP === 1 && (
                                                            <div className="absolute inset-0 bg-white/20 pointer-events-none" style={{ clipPath: 'polygon(20% 0%, 80% 0%, 100% 20%, 100% 80%, 80% 100%, 20% 100%, 0% 80%, 0% 20%)' }} />
                                                        )}
                                                        <div className="absolute inset-0 bg-blue-200/30 backdrop-blur-[1px] rounded-lg border-2 border-white/40" />
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    {/* Missile Trail Visual when active */}
                                    {isTarget && (
                                        <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
                                            <div className="w-full h-full border-2 border-red-500 rounded-full animate-ping opacity-50"></div>
                                        </div>
                                    )}
                                </div>
                            );
                        }))}

                        {/* --- ACTIVE MISSILES OVERLAY --- */}
                        {activeMissiles.map(missile => (
                            <div
                                key={missile.id}
                                className="missile-projectile"
                                style={{
                                    '--start-x': `${missile.startX}px`,
                                    '--start-y': `${missile.startY}px`,
                                    '--target-x': `${(missile.targetC * 12.5) + 6.25}%`,
                                    '--target-y': `${(missile.targetR * 12.5) + 6.25}%`,
                                    '--angle': `${Math.atan2(((missile.targetR * 12.5) + 6.25) - (missile.startY / window.innerHeight * 100), ((missile.targetC * 12.5) + 6.25) - (missile.startX / window.innerWidth * 100)) * (180 / Math.PI) + 90}deg`,
                                    position: 'absolute',
                                    left: 0, top: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 100
                                } as CSSProperties}
                            >
                                <div className="missile-body">
                                    {missile.type === 'MISSILE' ? (
                                        <Rocket size={24} className="text-white drop-shadow-md" fill="orange" style={{ transform: 'rotate(135deg)' }} />
                                    ) : (
                                        <div className="w-2 h-6 bg-yellow-300 rounded-full shadow-[0_0_10px_yellow]"></div>
                                    )}
                                    <div className={missile.type === 'MISSILE' ? "missile-trail" : "bullet-trail"}></div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* ULTIMATE BUTTON */}
                    <div className="w-[90%] mt-4 mb-2 flex items-center gap-3 justify-center">
                        <div className="relative w-16 h-16" onClick={(e) => e.stopPropagation()}>
                            <svg className="w-full h-full" viewBox="0 0 64 64">
                                {/* Background Circle */}
                                <circle
                                    cx="32" cy="32" r="28"
                                    className="text-slate-700"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                />
                                {/* Progress Circle */}
                                <circle
                                    cx="32" cy="32" r="28"
                                    className="text-red-500 transition-all duration-300"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                    strokeLinecap="round"
                                    strokeDasharray="176"
                                    strokeDashoffset={176 - (176 * (user.ultimateCharge || 0)) / 100}
                                    transform="rotate(-90 32 32)"
                                    style={{
                                        filter: (user.ultimateCharge || 0) >= 100
                                            ? 'drop-shadow(0 0 8px rgba(239, 68, 68, 0.8))'
                                            : 'none'
                                    }}
                                />
                            </svg>

                            {/* Center Button */}
                            <button
                                ref={ultButtonRef}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleUltimate();
                                }}
                                disabled={(user.ultimateCharge || 0) < 100 || isProcessing}
                                className={`
                            absolute inset-0 m-auto w-14 h-14 rounded-full flex items-center justify-center
                            border-4 shadow-lg transition-all duration-300 focus:outline-none
                            ${(user.ultimateCharge || 0) >= 100 && !isProcessing
                                ? 'bg-gradient-to-br from-red-600 to-red-800 border-yellow-400 hover:scale-110 cursor-pointer shadow-red-500/50 active:scale-95 ultimate-ready'
                                : 'bg-slate-800 border-slate-600 cursor-not-allowed opacity-70'}
                            ${isProcessing ? 'animate-pulse' : ''}
                        `}
                                aria-label="Ultimate Ability"
                            >
                                <div className="relative w-10 h-10">
                                    <img
                                        src={ULTIMATE_ICONS[user.selectedUltimate] || ULTIMATE_ICONS.MISSILE}
                                        className={`w-full h-full object-contain ${(user.ultimateCharge || 0) >= 100 ? 'animate-pulse' : ''
                                            }`}
                                        alt="Ultimate Ability"
                                    />
                                    {(user.ultimateCharge || 0) >= 100 && !isProcessing && (
                                        <div className="absolute -inset-1 bg-yellow-400/30 rounded-full animate-ping"></div>
                                    )}
                                </div>
                            </button>

                            {/* Charge Percentage */}
                            <div className={`
                        absolute -bottom-6 left-0 right-0 text-center text-xs font-bold
                        ${(user.ultimateCharge || 0) >= 100 ? 'text-yellow-300' : 'text-slate-300'}
                   `}>
                                {(user.ultimateCharge || 0) >= 100
                                    ? isProcessing ? 'ACTIVE!' : 'READY!'
                                    : `${Math.round(user.ultimateCharge || 0)}%`}
                            </div>
                        </div>
                    </div>

                    {/* BOOSTERS */}
                    <div className="flex gap-4 mt-2 justify-center">
                        {[PowerUpType.BOMB, PowerUpType.ELECTRIC, PowerUpType.COLOR_DRAIN, PowerUpType.SHUFFLE, PowerUpType.HAMMER].map(type => (
                            <button
                                key={type}
                                draggable
                                onDragStart={(e) => {
                                    e.dataTransfer.setData('boosterType', type);
                                    setActiveBoosterMode(type);
                                }}
                                onClick={() => {
                                    if (user.inventory[type] > 0) {
                                        if (type === PowerUpType.SHUFFLE) {
                                            handleShuffle();
                                        } else {
                                            setActiveBoosterMode(activeBoosterMode === type ? null : type);
                                        }
                                    }
                                }}
                                className={`relative w-12 h-12 bg-slate-800 rounded-xl border border-slate-600 flex items-center justify-center ${activeBoosterMode === type ? 'ring-2 ring-yellow-400' : ''}`}
                            >
                                <img src={POWERUP_IMAGES[type]} className="w-8 h-8" />
                                <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] w-5 h-5 flex items-center justify-center rounded-full border border-slate-900">
                                    {user.inventory[type]}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* ULTIMATE ABILITY BUTTON */}
            <div className="fixed bottom-4 right-4 z-50">
                <button
                    ref={ultButtonRef}
                    className={`ultimate-button ${isUltimateReady ? 'ready' : ''}`}
                    onClick={handleUltimate}
                    disabled={!isUltimateReady}
                >
                        <div
                            className="ultimate-progress"
                            style={{
                                background: `conic-gradient(#ffcc00 ${user.ultimateCharge || 0}%, #555 ${user.ultimateCharge || 0}% 100%)`
                            }}
                        ></div>
                        <div className="ultimate-icon">
                            <Zap className="ultimate-icon-svg" />
                        </div>
                        <div className="ultimate-text">
                            {isUltimateReady ? 'ULTIMATE READY!' : `${Math.min(100, Math.floor(user.ultimateCharge || 0))}%`}
                        </div>
                    </button>
                </div>
            
            {/* WIN/LOSE MODALS */}

            {/* BOSS WIN POPUP */}
            {showWinPopup && isBossLevel && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-slate-900 border-2 border-yellow-500 rounded-2xl p-8 max-w-md w-full text-center shadow-[0_0_50px_rgba(234,179,8,0.3)] relative overflow-hidden">
                        {/* Confetti / Victory Effects */}
                        <div className="absolute inset-0 pointer-events-none">
                            <div className="absolute top-0 left-1/4 w-2 h-2 bg-yellow-500 animate-ping"></div>
                            <div className="absolute top-10 right-1/4 w-2 h-2 bg-red-500 animate-ping delay-100"></div>
                            <div className="absolute bottom-10 left-1/3 w-2 h-2 bg-blue-500 animate-ping delay-200"></div>
                        </div>

                        <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-b from-yellow-300 to-yellow-600 mb-2 drop-shadow-sm uppercase tracking-wider">
                            VICTORY!
                        </h2>
                        <p className="text-slate-300 mb-6 font-medium">The Ancient Titan has been defeated!</p>

                        <div className="bg-slate-800/50 rounded-xl p-4 mb-6 border border-slate-700">
                            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-3">Rewards</h3>
                            <div className="flex justify-center gap-4">
                                <div className="flex flex-col items-center">
                                    <div className="w-12 h-12 bg-yellow-500/20 rounded-full flex items-center justify-center mb-1 border border-yellow-500/50">
                                        <img src={COIN_URL} className="w-8 h-8" />
                                    </div>
                                    <span className="text-yellow-400 font-bold">+2000</span>
                                </div>
                                <div className="flex flex-col items-center">
                                    <div className="w-12 h-12 bg-purple-500/20 rounded-full flex items-center justify-center mb-1 border border-purple-500/50">
                                        <Trophy className="w-6 h-6 text-purple-400" />
                                    </div>
                                    <span className="text-purple-400 font-bold">+200 XP</span>
                                </div>
                            </div>
                        </div>

                        <button
                            onClick={() => {
                                if (winRewards) onWin(3, score, rewardsDoubled);
                                setShowWinPopup(false);
                            }}
                            className="w-full py-4 bg-gradient-to-r from-yellow-600 to-yellow-700 hover:from-yellow-500 hover:to-yellow-600 text-white font-bold rounded-xl shadow-lg transform transition hover:scale-[1.02] active:scale-[0.98]"
                        >
                            CLAIM REWARDS
                        </button>
                        
                        {!rewardsDoubled && (
                            <button
                                onClick={handleDoubleRewards}
                                className="w-full mt-3 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold rounded-xl shadow-lg flex items-center justify-center gap-2 transform transition hover:scale-[1.02] active:scale-[0.98]"
                            >
                                <Video size={20} className="text-yellow-300" />
                                <span>Watch Ad to Double Rewards</span>
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* BOSS LOSS POPUP */}
            {showLosePopup && isBossLevel && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md animate-in fade-in duration-500">
                    <div className="bg-slate-900 border-2 border-red-900/50 rounded-2xl p-8 max-w-md w-full text-center shadow-[0_0_50px_rgba(220,38,38,0.2)] relative">
                        {/* Red Pulse Effect */}
                        <div className="absolute inset-0 bg-red-500/5 animate-pulse rounded-2xl pointer-events-none"></div>

                        <h2 className="text-3xl font-black text-red-500 mb-2 uppercase tracking-wider">
                            OUT OF MOVES!
                        </h2>
                        <p className="text-slate-400 mb-6">The Titan is still standing...</p>

                        <div className="bg-slate-800/80 rounded-xl p-6 mb-6 border border-slate-700 relative overflow-hidden">
                            <div className="flex justify-between text-sm font-bold text-slate-400 mb-2">
                                <span>Boss HP Remaining</span>
                                <span className="text-red-400">{Math.ceil(bossHp).toLocaleString()}</span>
                            </div>
                            <div className="h-4 bg-slate-900 rounded-full overflow-hidden border border-slate-700">
                                <div
                                    className="h-full bg-red-600"
                                    style={{ width: `${(bossHp / bossMaxHp) * 100}%` }}
                                ></div>
                            </div>
                            <div className="mt-4 flex items-center justify-center gap-2 text-sm text-slate-500">
                                <span>Attempts Left Today:</span>
                                <span className={`font-bold ${getBossAttemptsRemaining(user) > 0 ? 'text-green-400' : 'text-red-500'}`}>
                                    {getBossAttemptsRemaining(user)} / {BOSS_ATTEMPTS_PER_DAY}
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3">
                            {getBossAttemptsRemaining(user) > 0 ? (
                                <button
                                    onClick={() => {
                                        onQuit(); // For now, quit to map to ensure state reset
                                    }}
                                    className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl border border-slate-500 transition-colors"
                                >
                                    TRY AGAIN
                                </button>
                            ) : (
                                <div className="p-3 bg-red-900/20 border border-red-900/50 rounded-xl text-red-400 text-sm font-bold mb-2">
                                    No attempts remaining today. Come back tomorrow!
                                </div>
                            )}

                            <button
                                onClick={onQuit}
                                className="w-full py-3 bg-transparent hover:bg-slate-800 text-slate-400 font-bold rounded-xl border border-slate-700 transition-colors"
                            >
                                EXIT
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* GENERIC WIN POPUP */}
            {showWinPopup && !isBossLevel && winRewards !== null && (
                <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center backdrop-blur-sm">
                    <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-8 rounded-3xl border-4 border-yellow-500 text-center max-w-sm shadow-2xl animate-in zoom-in duration-300" style={{ animationDuration: '0.3s' }}>
                        <h2 className="text-4xl font-black text-yellow-400 mb-4 drop-shadow-lg">LEVEL COMPLETE!</h2>

                        <div className="bg-slate-700/50 rounded-2xl p-4 mb-6">
                            <div className="flex justify-around items-center">
                                <div className="text-center">
                                    <div className="flex gap-1 mb-1">
                                        {[...Array(3)].map((_, i) => (
                                            <div
                                                key={i}
                                                className={`text-3xl transition-all duration-300 ${i < winRewards.stars ? 'opacity-100 scale-100' : 'opacity-30 scale-75'}`}
                                                style={{ animationDelay: `${i * 200}ms` }}
                                            >
                                                ⭐
                                            </div>
                                        ))}
                                    </div>
                                    <div className="text-yellow-400 font-bold text-xl">{winRewards.stars} Stars</div>
                                </div>
                                <div className="text-center">
                                    <div className="text-3xl mb-1">🎯</div>
                                    <div className="text-blue-400 font-bold text-xl">{winRewards.xp} XP</div>
                                </div>
                                <div className="text-center">
                                    <div className="text-3xl mb-1">💰</div>
                                    <div className="text-amber-400 font-bold text-xl">{winRewards.gold}</div>
                                </div>
                            </div>
                        </div>

                        <div className="text-white mb-6">
                            <p className="text-lg font-semibold">Score: {score}</p>
                        </div>

                        <button onClick={() => winRewards && onWin(score, winRewards.stars, rewardsDoubled)} className="w-full bg-green-600 hover:bg-green-500 text-white font-bold py-3 rounded-xl shadow-lg">
                            Continue
                        </button>

                        {!rewardsDoubled && (
                            <button
                                onClick={handleDoubleRewards}
                                className="w-full mt-3 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold rounded-xl shadow-lg flex items-center justify-center gap-2"
                            >
                                <Video size={20} className="text-yellow-300" />
                                <span>Watch Ad to Double Rewards</span>
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* OUT OF MOVES MODAL */}
            {gameStatus === GameStatus.OUT_OF_MOVES && (
                <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center backdrop-blur-sm">
                    <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-8 rounded-3xl border-4 border-red-500 text-center max-w-sm shadow-2xl animate-in zoom-in duration-300" style={{ animationDuration: '0.3s' }}>
                        <h2 className="text-4xl font-black text-red-400 mb-4 drop-shadow-lg">OUT OF MOVES!</h2>

                        <div className="text-white mb-6">
                            <p className="text-lg font-semibold">Score: {score}</p>
                        </div>

                        <button
                            onClick={() => {
                                onBuyMoves(2000);
                                setGameStatus(GameStatus.PLAYING);
                                audioManager.playSFX('match_big');
                            }}
                            disabled={user.coins < 2000}
                            className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-lg flex flex-col items-center justify-center leading-tight mb-4"
                        >
                            <span>+5 Moves & Boosters</span>
                            <span className="text-xs font-normal opacity-80 flex items-center gap-1"><img src={COIN_URL} className="w-3 h-3" /> 2000</span>
                        </button>
                        <button onClick={onLose} className="text-slate-400 font-bold py-2">
                            Give Up
                        </button>
                    </div>
                </div>
            )}

            {showEventComplete && (
                <div className="absolute top-10 left-1/2 -translate-x-1/2 z-40 pointer-events-none">
                    <div className="bg-gradient-to-r from-emerald-500 to-lime-500 text-white px-8 py-4 rounded-2xl shadow-2xl flex flex-col items-center gap-1 animate-in fade-in duration-200">
                        <div className="text-xs uppercase tracking-[0.35em] font-black opacity-80">Event Complete</div>
                        <div className="text-2xl font-black tracking-wide">Boss Fight Complete</div>
                        <div className="flex items-center gap-2 text-sm font-mono">
                            <span>+500</span>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-yellow-300" viewBox="0 0 20 20" fill="currentColor">
                                <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.928V7.828a2.5 2.5 0 10-2 0v.086a1.5 1.5 0 01-.83 2.34c-.4.18-.88.262-1.34.15a4.001 4.001 0 011.31-6.472 4.5 4.5 0 015.44.265V4a1 1 0 10-2 0v1.708a2.5 2.5 0 00-1.17-.354V4a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                            <span className="mr-2">+100</span>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-blue-300" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 100 2v3a1 1 0 102 0v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                            </svg>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
};

