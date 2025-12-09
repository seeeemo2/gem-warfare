
import React, { useEffect, useState } from 'react';
import { Play, ScrollText, User, ShoppingBag, Trophy, LogOut, Gamepad2, Ticket, Sword, Skull, Lock, Gift, Calendar, Target, Zap, Hexagon, Star, Sparkles, Coins, Gem, Box, Heart, CheckCircle, X, Clock } from 'lucide-react';
import { ViewState, BOSS_LEVEL_ID, UltimateType } from '../types';
import { audioManager } from '../utils/audioManager';
import { adsManager } from '../utils/adsManager';
import { signInWithGoogle, signInWithGooglePlayGames, handleGooglePlayGamesCredential, signOut } from '../utils/supabaseClient';
import { BOSS_IMAGE_URL, BOSS_ATTEMPTS_PER_DAY, WHEEL_REWARDS } from '../constants';
import { getPriorityActiveEvent, getBossAttemptsRemaining } from '../utils/eventManager';

interface HomeViewProps {
    user: any;
    changeView: (view: ViewState, levelId?: number) => void;
    onOpenLeaderboard: () => void;
    onGuestLogin?: () => void;
    onCollectDailyLoginReward?: () => void;
    onBossFightEvent?: () => void;
    onSpinWheel: () => { rewardIndex: number, reward: any } | null;
    onSelectUltimate: (type: UltimateType) => void;
    onClaimDoubleReward: (reward: any) => void;
}

const HomeView: React.FC<HomeViewProps> = ({ user, changeView, onOpenLeaderboard, onGuestLogin, onCollectDailyLoginReward, onBossFightEvent, onSpinWheel, onSelectUltimate, onClaimDoubleReward }) => {
    const [bossTimer, setBossTimer] = useState("Loading...");
    const [canFightBoss, setCanFightBoss] = useState(false);
    const [bossShake, setBossShake] = useState(false);
    const [showDailyModal, setShowDailyModal] = useState(false);
    const [canClaimDaily, setCanClaimDaily] = useState(false);
    const [dailyTimerStr, setDailyTimerStr] = useState("");
    const [wheelTimerStr, setWheelTimerStr] = useState("");
    
    // Lucky Wheel State
    const [showWheel, setShowWheel] = useState(false);
    const [rotation, setRotation] = useState(0);
    const [isSpinning, setIsSpinning] = useState(false);
    const [spinResult, setSpinResult] = useState<{ reward: any } | null>(null);
    const [rewardsDoubled, setRewardsDoubled] = useState(false);

    // Ultimate Selector State
    const [showUltimates, setShowUltimates] = useState(false);

    // Get active user event (priority-based)
    const activeEvent = getPriorityActiveEvent();

    useEffect(() => {
        audioManager.playSFX('match_small');
    }, []);

    // Boss Event Timer Logic - Active on Thursday (4), Friday (5), Saturday (6)
    useEffect(() => {
        const updateBossTimer = () => {
            const now = Date.now();
            const today = new Date(now);
            const currentDay = today.getDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
            const isBossDay = currentDay === 4 || currentDay === 5 || currentDay === 6; // Thu, Fri, Sat
            const attemptsLeft = getBossAttemptsRemaining(user);
            const oneDayMs = 24 * 60 * 60 * 1000;

            if (isBossDay && user.bossState?.isActive) {
                setCanFightBoss(attemptsLeft > 0);

                const lastReset = user.bossLastResetTimestamp || 0;
                const resetAt = lastReset ? lastReset + oneDayMs : now + oneDayMs;
                const remaining = Math.max(0, resetAt - now);
                const h = Math.floor(remaining / (1000 * 60 * 60));
                const m = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
                const s = Math.floor((remaining % (1000 * 60)) / 1000);
                const pad = (n: number) => n.toString().padStart(2, '0');
                setBossTimer(`Next reset in ${pad(h)}:${pad(m)}:${pad(s)}`);
            } else {
                setCanFightBoss(false);
                // Calculate days until Thursday
                let daysToWait;
                if (currentDay === 0) daysToWait = 4; // Sunday -> Thursday
                else if (currentDay === 1) daysToWait = 3; // Monday -> Thursday
                else if (currentDay === 2) daysToWait = 2; // Tuesday -> Thursday
                else if (currentDay === 3) daysToWait = 1; // Wednesday -> Thursday
                else daysToWait = 0; // Already Thu/Fri/Sat
                setBossTimer(daysToWait === 0 ? "STARTING..." : `STARTS IN ${daysToWait} DAYS`);
            }
        };

        updateBossTimer();
        const interval = setInterval(updateBossTimer, 1000);
        return () => clearInterval(interval);
    }, [user.bossState, user.bossLastResetTimestamp]);

    useEffect(() => {
        const updateTimers = () => {
            const now = Date.now();
            const oneDayMs = 24 * 60 * 60 * 1000;
            
            // 1. Daily Login Reward Timer
            const last = user.lastDailyClaimTimestamp || 0;
            if (!last) {
                setCanClaimDaily(true);
                setDailyTimerStr("");
            } else {
                const diff = now - last;
                if (diff >= oneDayMs) {
                    setCanClaimDaily(true);
                    setDailyTimerStr("");
                } else {
                    setCanClaimDaily(false);
                    const msRemaining = oneDayMs - diff;
                    const h = Math.floor(msRemaining / (1000 * 60 * 60));
                    const m = Math.floor((msRemaining % (1000 * 60 * 60)) / (1000 * 60));
                    const s = Math.floor((msRemaining % (1000 * 60)) / 1000);
                    const pad = (n: number) => n.toString().padStart(2, '0');
                    setDailyTimerStr(`${pad(h)}:${pad(m)}:${pad(s)}`);
                }
            }

            // 2. Lucky Wheel Timer (Resets at 00:00)
            const lastSpin = new Date(user.lastFreeLuckySpin || 0);
            const today = new Date(now);
            const isSameDay = lastSpin.getDate() === today.getDate() && 
                              lastSpin.getMonth() === today.getMonth() && 
                              lastSpin.getFullYear() === today.getFullYear();
            const available = !user.lastFreeLuckySpin || !isSameDay;

            if (available) {
                setWheelTimerStr("");
            } else {
                const tomorrow = new Date(now);
                tomorrow.setDate(tomorrow.getDate() + 1);
                tomorrow.setHours(0, 0, 0, 0);
                const diff = tomorrow.getTime() - now;
                const h = Math.floor(diff / (1000 * 60 * 60));
                const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                const s = Math.floor((diff % (1000 * 60)) / 1000);
                const pad = (n: number) => n.toString().padStart(2, '0');
                setWheelTimerStr(`${pad(h)}:${pad(m)}:${pad(s)}`);
            }
        };

        updateTimers();
        const interval = setInterval(updateTimers, 1000);
        return () => clearInterval(interval);
    }, [user.lastDailyClaimTimestamp, user.dailyLoginDay, user.lastFreeLuckySpin]);

    useEffect(() => {
        if (canClaimDaily) {
            setShowDailyModal(true);
            audioManager.playSFX('click');
        }
    }, [canClaimDaily]);

    const handleViewChange = (view: ViewState, levelId?: number) => {
        audioManager.playSFX('click');
        changeView(view, levelId);
    }

    const handleLogin = () => {
        audioManager.playSFX('click');
        signInWithGoogle();
    }

    const handleGooglePlayGamesLogin = async () => {
        audioManager.playSFX('click');
        try {
            await signInWithGooglePlayGames();
        } catch (error) {
            console.error('Google Play Games login failed:', error);
            // Fallback to regular Google login
            signInWithGoogle();
        }
    }

    const handleGooglePlayGamesCredentialReceived = async (credential: string) => {
        try {
            await handleGooglePlayGamesCredential(credential);
        } catch (error) {
            console.error('Google Play Games credential handling failed:', error);
        }
    }

    const handleGuest = () => {
        audioManager.playSFX('click');
        if (onGuestLogin) onGuestLogin();
    }

    const getEventIcon = (eventId: string) => {
        switch (eventId) {
            case 'bomb-frenzy': return <Target className="w-6 h-6" />;
            case 'boss-fight': return <Trophy className="w-6 h-6" />;
            case 'double-xp': return <Star className="w-6 h-6" />;
            case 'color-rush': return <Hexagon className="w-6 h-6" />;
            default: return <Calendar className="w-6 h-6" />;
        }
    };

    const getEventGradient = (eventId: string) => {
        switch (eventId) {
            case 'bomb-frenzy': return 'border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.5)]';
            case 'boss-fight': return 'border-purple-500 shadow-[0_0_20px_rgba(168,85,247,0.5)]';
            case 'double-xp': return 'border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.5)]';
            case 'color-rush': return 'border-green-500 shadow-[0_0_20px_rgba(16,185,129,0.5)]';
            default: return 'border-slate-500 shadow-[0_0_20px_rgba(148,163,184,0.5)]';
        }
    };

    const getEventBackground = (eventId: string) => {
        switch (eventId) {
            case 'bomb-frenzy': return 'bg-gradient-to-t from-red-900/90 via-transparent to-transparent';
            case 'boss-fight': return 'bg-gradient-to-t from-purple-900/90 via-transparent to-transparent';
            case 'double-xp': return 'bg-gradient-to-t from-blue-900/90 via-transparent to-transparent';
            case 'color-rush': return 'bg-gradient-to-t from-green-900/90 via-transparent to-transparent';
            default: return 'bg-gradient-to-t from-slate-900/90 via-transparent to-transparent';
        }
    };

    const handleEventClick = (eventId: string) => {
        switch (eventId) {
            case 'bomb-frenzy':
                // Navigate to Bomb Frenzy event gameplay
                changeView(ViewState.GAME, 'bomb-frenzy-event');
                break;
            case 'boss-fight':
                const attemptsLeft = getBossAttemptsRemaining(user);
                if (attemptsLeft <= 0) {
                     audioManager.playSFX('error');
                     window.alert("You have used all attempts for today. Come back tomorrow!");
                     return;
                }
                onBossFightEvent?.();
                break;
            default:
                // Default to map for unknown events
                changeView(ViewState.MAP);
        }
    };

    const handleLogout = async () => {
        audioManager.playSFX('click');
        await signOut();
    };

    const handleDailyReward = () => {
        if (!onCollectDailyLoginReward || !canClaimDaily) return;
        onCollectDailyLoginReward();
        setShowDailyModal(false);
    }

    const handleSpin = () => {
        if (!onSpinWheel) return;
        const result = onSpinWheel();
        if (result) {
            setIsSpinning(true);
            setRewardsDoubled(false);
            
            // Configuration
            const startRot = rotation;
            const count = WHEEL_REWARDS.length;
            const segmentAngle = 360 / count;
            
            // 1. Calculate Target
            const prizeAngle = (result.rewardIndex * segmentAngle) + (segmentAngle / 2);
            // Target is to align prizeAngle with Top (0 deg).
            // Rotation required = (360 - prizeAngle).
            // We calculate relative distance to keep rotation continuous positive.
            const targetRelAngle = (360 - prizeAngle) % 360;
            const startMod = startRot % 360;
            const dist = (targetRelAngle - startMod + 360) % 360;
            
            const minSpins = 5; 
            const mainRotation = (360 * minSpins) + dist;
            const finalRot = startRot + mainRotation;

            // 2. Animation Phases
            const ANTICIPATION_ANGLE = 40; // Degrees to pull back
            const ANTICIPATION_DURATION = 600; // ms
            const SPIN_DURATION = 4500; // ms
            const TOTAL_DURATION = ANTICIPATION_DURATION + SPIN_DURATION;
            
            const startTime = Date.now();
            let lastTick = Math.floor(startRot / segmentAngle);

            const tick = () => {
                const now = Date.now();
                const elapsed = now - startTime;
                
                if (elapsed >= TOTAL_DURATION) {
                    setRotation(finalRot);
                    setIsSpinning(false);
                    setSpinResult(result);
                    audioManager.playSFX('match_big');
                    return;
                }

                let currentRot;
                
                if (elapsed < ANTICIPATION_DURATION) {
                    // Phase 1: Anticipation (Wind-up)
                    // Pull back smoothly
                    const p = elapsed / ANTICIPATION_DURATION;
                    // EaseInOutQuad for smooth back motion
                    const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
                    currentRot = startRot - (ANTICIPATION_ANGLE * ease);
                } else {
                    // Phase 2: The Release & Spin
                    const spinElapsed = elapsed - ANTICIPATION_DURATION;
                    const p = spinElapsed / SPIN_DURATION;
                    
                    // Custom Easing: Cubic Out (Fast start, long tail)
                    // We start from (startRot - ANTICIPATION_ANGLE) and go to finalRot
                    const realStart = startRot - ANTICIPATION_ANGLE;
                    const totalTravel = finalRot - realStart;
                    
                    // Quartic Ease Out: 1 - (1-t)^4
                    const ease = 1 - Math.pow(1 - p, 4);
                    
                    currentRot = realStart + (totalTravel * ease);
                }

                setRotation(currentRot);
                
                // Sound Logic
                // Play tick when we cross a segment boundary
                const curTick = Math.floor(currentRot / segmentAngle);
                if (curTick !== lastTick) {
                     audioManager.playSFX('click');
                     lastTick = curTick;
                }
                
                requestAnimationFrame(tick);
            };
            
            requestAnimationFrame(tick);
        } else {
            audioManager.playSFX('error');
        }
    };

    const isSpinAvailable = () => {
        if (!user.lastFreeLuckySpin) return true;
        const last = new Date(user.lastFreeLuckySpin);
        const now = new Date();
        return last.getDate() !== now.getDate() || last.getMonth() !== now.getMonth() || last.getFullYear() !== now.getFullYear();
    };

    // --- LUCKY WHEEL DOUBLE REWARD ---
    const handleDoubleSpinReward = async () => {
        if (!spinResult || rewardsDoubled) return;

        try {
            await adsManager.showRewardedAd(() => {
                // Call App.tsx to actually add the reward
                onClaimDoubleReward(spinResult.reward);
                
                // Update UI
                setRewardsDoubled(true);
                audioManager.playSFX('powerup_create');
            });
        } catch (error) {
            console.error("Ad failed or skipped", error);
        }
    };

    // --- NOT LOGGED IN ---
    if (!user.user_id && !user.isGuest) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-6 relative overflow-hidden z-20">
                <div className="absolute top-10 left-10 w-20 h-20 bg-purple-500 rounded-full blur-3xl opacity-30 animate-pulse"></div>
                <div className="absolute bottom-20 right-10 w-32 h-32 bg-blue-500 rounded-full blur-3xl opacity-30 animate-pulse"></div>

                <div className="bg-slate-800/90 p-8 rounded-3xl border border-slate-600 shadow-2xl w-full max-w-sm backdrop-blur-md text-center flex flex-col items-center gap-4">

                    <div className="bg-indigo-500 w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg transform rotate-3 mb-2">
                        <Play fill="white" className="text-white" size={32} />
                    </div>

                    <div>
                        <h1 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-pink-300 via-purple-300 to-indigo-400 drop-shadow-lg mb-1">
                            Gem Warfare
                        </h1>
                        <p className="text-slate-300 text-sm">Save your progress & compete!</p>
                    </div>

                    <div className="w-full flex flex-col gap-3 mt-4">
                        <button
                            onClick={handleLogin}
                            className="w-full bg-white text-slate-900 font-bold py-3 px-6 rounded-xl shadow-lg flex items-center justify-center gap-3 hover:bg-slate-100 transition-transform active:scale-95"
                        >
                            <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="G" className="w-5 h-5" />
                            Sign in with Google
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    // --- MAIN MENU ---
    return (
        <div className="flex-1 flex flex-col items-center justify-center space-y-6 p-6 relative overflow-hidden">
            {/* Decorations */}
            <div className="absolute top-10 left-10 w-20 h-20 bg-purple-500 rounded-full blur-3xl opacity-30 animate-pulse"></div>
            <div className="absolute bottom-20 right-10 w-32 h-32 bg-blue-500 rounded-full blur-3xl opacity-30 animate-pulse"></div>

            <div className="text-center z-10 flex flex-col items-center">
                <h1 className="text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-pink-300 via-purple-300 to-indigo-400 drop-shadow-lg pb-4">
                    Gem Warfare
                </h1>

                {/* Profile Card */}
                <div className="bg-slate-800/80 backdrop-blur-sm p-4 rounded-2xl border border-slate-700 flex items-center gap-4 shadow-xl mb-6">
                    <div className="relative">
                        {user.isGuest ? (
                            <div className="w-14 h-14 rounded-full bg-slate-600 flex items-center justify-center border-2 border-slate-400">
                                <User className="text-slate-300" />
                            </div>
                        ) : (
                            <img
                                src={user.picture || "https://ui-avatars.com/api/?name=" + user.username}
                                alt="Profile"
                                className="w-14 h-14 rounded-full border-2 border-indigo-500 shadow-md"
                            />
                        )}
                        <div className="absolute -bottom-1 -right-1 bg-yellow-500 text-slate-900 text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full">
                            {user.level}
                        </div>
                    </div>
                    <div className="text-left">
                        <h2 className="text-white font-bold text-lg leading-tight">{user.username}</h2>
                        <p className="text-slate-400 text-xs">{user.isGuest ? 'Guest Account' : user.email}</p>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="ml-2 p-2 bg-slate-700/50 hover:bg-red-500/20 hover:text-red-400 rounded-lg transition-colors text-slate-400"
                        title="Sign Out"
                    >
                        <LogOut size={18} />
                    </button>
                </div>
            </div>

            <div className="flex flex-col gap-3 w-full max-w-xs z-10">
                {/* ACTIVE EVENT CARD */}
                {activeEvent && (
                    <button
                        onClick={() => handleEventClick(activeEvent.id)}
                        className={`group relative w-full overflow-hidden rounded-2xl border-2 transition-all
                            ${getEventGradient(activeEvent.id)}
                            hover:scale-105 active:scale-95 cursor-pointer
                        `}
                    >
                        {/* Background Image & Overlay */}
                        <div className="absolute inset-0 bg-slate-900">
                            <div className={`w-full h-full ${getEventBackground(activeEvent.id)} opacity-60`}></div>
                        </div>

                        {/* Content */}
                        <div className="relative p-4 flex items-center justify-between">
                            <div className="flex flex-col items-start">
                                <div className="flex items-center gap-2 mb-1">
                                    {getEventIcon(activeEvent.id)}
                                    <span className="text-white font-black italic tracking-wider text-sm animate-pulse">
                                        {activeEvent.name.toUpperCase()}
                                    </span>
                                </div>
                                <h3 className="text-2xl font-black text-white drop-shadow-md italic">PLAY NOW!</h3>
                                <div className="bg-black/60 text-white text-xs font-mono px-2 py-1 rounded mt-2 border border-white/30">
                                    <div className="w-2 h-2 rounded-full bg-green-500 animate-ping"></div>
                                    <span>ACTIVE</span>
                                </div>
                                <div className="text-xs text-white/80 mt-1 font-bold">
                                    {Math.floor((activeEvent.endTime - Date.now()) / (60 * 60 * 1000))}h remaining
                                </div>
                            </div>
                            <div className="h-12 w-12 rounded-full bg-gradient-to-r from-yellow-400 to-orange-500 border-4 border-yellow-300 flex items-center justify-center shadow-lg group-hover:rotate-12 transition-transform">
                                <Zap className="text-white" size={24} />
                            </div>
                        </div>

                        {/* Animated Shine */}
                        <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-[200%] group-hover:translate-x-[200%] transition-transform duration-1000 skew-x-12"></div>
                    </button>
                )}

                {/* BOSS FIGHT EVENT BUTTON */}
                {(!activeEvent || activeEvent.id !== 'boss-fight') && (
                    <button
                        onClick={() => {
                            const attemptsLeft = getBossAttemptsRemaining(user);
                            
                            if (attemptsLeft <= 0) {
                                audioManager.playSFX('error');
                                setBossShake(true);
                                setTimeout(() => setBossShake(false), 500);
                                window.alert("You have used all attempts for today. Come back tomorrow!");
                                return;
                            }

                            if (!canFightBoss) {
                                audioManager.playSFX('error');
                                setBossShake(true);
                                setTimeout(() => setBossShake(false), 500);
                                return;
                            }
                            onBossFightEvent?.();
                        }}
                        className={`group relative w-full overflow-hidden rounded-2xl border-2 shadow-[0_0_20px_rgba(239,68,68,0.5)] transition-all
                        ${(getBossAttemptsRemaining(user) > 0 && canFightBoss)
                                ? 'border-red-500 hover:scale-105 active:scale-95 cursor-pointer'
                                : 'border-slate-600 grayscale opacity-80 cursor-not-allowed'
                            }
                        ${bossShake ? ' animate-bounce' : ''}
                    `}
                    >
                        {/* Background Image & Overlay */}
                        <div className="absolute inset-0 bg-slate-900">
                            <img src={BOSS_IMAGE_URL} className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity group-hover:scale-110 duration-700" style={{ objectPosition: 'center 20%' }} />
                            <div className="absolute inset-0 bg-gradient-to-t from-red-900/90 via-transparent to-transparent"></div>
                            {!canFightBoss && <div className="absolute inset-0 bg-black/50 flex items-center justify-center"><Lock size={48} className="text-white/50" /></div>}
                        </div>

                        {/* Content */}
                        <div className="relative p-4 flex items-center justify-between">
                            <div className="flex flex-col items-start">
                                <div className="flex items-center gap-2 mb-1">
                                    <Skull className={`${canFightBoss ? 'text-red-500 animate-pulse' : 'text-slate-400'}`} size={20} fill="currentColor" />
                                    <span className={`${canFightBoss ? 'text-red-400' : 'text-slate-400'} font-black italic tracking-wider text-sm`}>BOSS EVENT</span>
                                </div>
                                <h3 className="text-2xl font-black text-white drop-shadow-md italic">{(getBossAttemptsRemaining(user) > 0 && canFightBoss) ? "FIGHT NOW!" : "No Attempts Left"}</h3>
                                <div className="bg-black/60 text-red-200 text-xs font-mono px-2 py-1 rounded mt-2 border border-red-500/30 flex flex-col items-start gap-1">
                                    {(getBossAttemptsRemaining(user) > 0 && canFightBoss) && <div className="w-2 h-2 rounded-full bg-red-500 animate-ping"></div>}
                                    <span>{bossTimer}</span>
                                </div>
                                <div className="text-xs text-red-300 mt-1 font-bold">
                                    Attempts: {getBossAttemptsRemaining(user)}/{BOSS_ATTEMPTS_PER_DAY}
                                </div>
                            </div>
                            {canFightBoss && (
                                <div className="h-12 w-12 rounded-full bg-red-600 border-4 border-red-400 flex items-center justify-center shadow-lg group-hover:rotate-12 transition-transform">
                                    <Sword className="text-white" size={24} />
                                </div>
                            )}
                        </div>

                        {/* Animated Shine */}
                        {canFightBoss && <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-[200%] group-hover:translate-x-[200%] transition-transform duration-1000 skew-x-12"></div>}
                    </button>
                )}

                <button
                    onClick={() => {
                        audioManager.playSFX('click');
                        // Example: Show Interstitial Ad before entering Map
                        adsManager.showInterstitialAd(() => {
                            handleViewChange(ViewState.MAP);
                        });
                    }}
                    onMouseEnter={() => audioManager.playSFX('button_click')}
                    className="group relative bg-gradient-to-r from-pink-500 to-rose-500 text-white p-4 rounded-2xl shadow-xl hover:brightness-110 transition-all flex items-center justify-center gap-3 font-bold text-xl border-b-4 border-rose-700 active:border-b-0 active:translate-y-1"
                >
                    <Play fill="white" size={28} />
                    Adventure Map
                    <div className="absolute -top-2 -right-2 bg-yellow-400 text-xs text-rose-900 font-bold px-2 py-0.5 rounded-full animate-bounce">
                        GO!
                    </div>
                </button>

                {/* Battle Pass Button */}
                <button
                    onClick={() => handleViewChange(ViewState.BATTLE_PASS)}
                    className="bg-gradient-to-r from-amber-500 to-orange-600 text-white p-3 rounded-2xl shadow-lg hover:brightness-110 transition-all flex items-center justify-center gap-3 font-bold border-b-4 border-orange-800 active:translate-y-1 active:border-b-0"
                >
                    <Ticket size={24} className="text-yellow-100" />
                    Battle Pass
                    {user.bpLevel < 100 && (
                        <div className="bg-red-500 text-white text-[10px] px-2 py-0.5 rounded-full ml-auto">
                            Lv {user.bpLevel}
                        </div>
                    )}
                </button>

                <div className="grid grid-cols-2 gap-3">
                    <button
                        onClick={() => handleViewChange(ViewState.QUESTS)}
                        className="flex flex-col items-center justify-center bg-slate-800 hover:bg-slate-700 border border-slate-600 p-3 rounded-xl transition-all shadow-lg text-indigo-100"
                    >
                        <ScrollText size={24} className="mb-1 text-green-400" />
                        <span className="text-xs font-semibold">Quests</span>
                    </button>
                    <button
                        onClick={() => { audioManager.playSFX('click'); onOpenLeaderboard(); }}
                        className="flex flex-col items-center justify-center bg-slate-800 hover:bg-slate-700 border border-slate-600 p-3 rounded-xl transition-all shadow-lg text-indigo-100"
                    >
                        <Trophy size={24} className="mb-1 text-yellow-400" />
                        <span className="text-xs font-semibold">Leaderboard</span>
                    </button>
                    <button
                        onClick={() => handleViewChange(ViewState.PROFILE)}
                        className="flex flex-col items-center justify-center bg-slate-800 hover:bg-slate-700 border border-slate-600 p-3 rounded-xl transition-all shadow-lg text-indigo-100"
                    >
                        <User size={24} className="mb-1 text-purple-400" />
                        <span className="text-xs font-semibold">Profile</span>
                    </button>
                    <button
                        onClick={() => handleViewChange(ViewState.SHOP)}
                        className="flex flex-col items-center justify-center bg-slate-800 hover:bg-slate-700 border border-slate-600 p-3 rounded-xl transition-all shadow-lg text-indigo-100"
                    >
                        <ShoppingBag size={24} className="mb-1 text-blue-400" />
                        <span className="text-xs font-semibold">Shop</span>
                    </button>
                </div>

                <button
                    onClick={() => { audioManager.playSFX('click'); setShowDailyModal(true); }}
                    disabled={!canClaimDaily}
                    className={`mt-2 flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border transition-all shadow-md ${canClaimDaily ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-900 border-emerald-700' : 'bg-slate-800 text-slate-400 border-slate-600 cursor-not-allowed'}`}
                >
                    <Gift size={18} />
                    {canClaimDaily ? 'Daily Reward Ready' : dailyTimerStr ? `Next reward in ${dailyTimerStr}` : 'Daily Reward'}
                </button>

                <div className="flex gap-2 mt-1 w-full">
                    <button
                        onClick={() => { audioManager.playSFX('click'); setShowWheel(true); }}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold border transition-all shadow-md bg-gradient-to-r from-fuchsia-600 to-purple-600 border-fuchsia-400 text-white hover:brightness-110 relative overflow-hidden"
                    >
                        <Sparkles size={18} className="animate-spin-slow" />
                        Lucky Wheel
                        {isSpinAvailable() && (
                            <div className="absolute top-1 right-1 w-3 h-3 bg-red-500 rounded-full border border-white animate-ping"></div>
                        )}
                        {!isSpinAvailable() && wheelTimerStr && (
                            <span className="text-[10px] absolute bottom-1 right-2 font-mono opacity-80">{wheelTimerStr}</span>
                        )}
                    </button>
                    
                    <button
                        onClick={() => { audioManager.playSFX('click'); setShowUltimates(true); }}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold border transition-all shadow-md bg-gradient-to-r from-slate-700 to-slate-800 border-slate-500 text-slate-200 hover:brightness-110"
                    >
                        <Zap size={18} className={user.ultimateCharge >= 100 ? 'text-yellow-400' : 'text-slate-400'} />
                        Loadout
                    </button>
                </div>
            </div>

            {/* Lucky Wheel Modal */}
            {showWheel && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md animate-in fade-in">
                    <div className="bg-slate-800 rounded-2xl p-6 w-[95%] max-w-md border-2 border-yellow-500 shadow-[0_0_50px_rgba(234,179,8,0.2)] flex flex-col items-center relative overflow-hidden">
                        <button 
                            onClick={() => { 
                                setShowWheel(false); 
                                setSpinResult(null); 
                                setRewardsDoubled(false);
                            }} 
                            className="absolute top-4 right-4 text-slate-400 hover:text-white z-10"
                        >
                            <X size={24} />
                        </button>

                        <h2 className="text-3xl font-black text-yellow-400 mb-6 flex items-center gap-2 italic">
                            <Sparkles className="text-yellow-200 animate-pulse" />
                            LUCKY WHEEL
                            <Sparkles className="text-yellow-200 animate-pulse" />
                        </h2>

                        <div className="relative w-64 h-64 mb-8">
                            {/* Wheel SVG or Component */}
                            <div className="w-full h-full rounded-full border-4 border-yellow-600 shadow-2xl relative overflow-hidden" style={{ transform: `rotate(${rotation}deg)`, transition: isSpinning ? 'none' : 'transform 4.5s cubic-bezier(0.2, 0.8, 0.2, 1)' }}>
                                {/* Wheel Segments */}
                                {WHEEL_REWARDS.map((reward, index) => {
                                    const angle = 360 / WHEEL_REWARDS.length;
                                    return (
                                        <div 
                                            key={reward.id}
                                            className="absolute w-full h-full top-0 left-0"
                                            style={{ transform: `rotate(${index * angle}deg)` }}
                                        >
                                            <div 
                                                className="absolute w-full h-full top-0 left-0 origin-bottom-center"
                                                style={{ 
                                                    backgroundColor: reward.color,
                                                    clipPath: 'polygon(50% 50%, 100% 0, 100% 0, 50% 0)' // Simple approximation, better with SVG
                                                }}
                                            ></div>
                                            {/* Better Wheel using Conic Gradient in CSS */}
                                        </div>
                                    );
                                })}
                                
                                {/* CSS Conic Gradient Wheel */}
                                <div className="absolute inset-0 w-full h-full rounded-full" style={{ background: `conic-gradient(${WHEEL_REWARDS.map((r, i) => `${r.color} ${i * (360/WHEEL_REWARDS.length)}deg ${(i + 1) * (360/WHEEL_REWARDS.length)}deg`).join(', ')})` }}></div>

                                {/* Icons */}
                                {WHEEL_REWARDS.map((reward, index) => {
                                    const count = WHEEL_REWARDS.length;
                                    const angle = 360 / count;
                                    const rotation = (index * angle) + (angle / 2);
                                    return (
                                        <div 
                                            key={reward.id}
                                            className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-1/2 origin-bottom flex flex-col items-center pt-4"
                                            style={{ transform: `rotate(${rotation}deg)` }}
                                        >
                                            <img src={reward.img} className="w-8 h-8 mb-1 drop-shadow-md" style={{ transform: `rotate(${-rotation}deg)` }} />
                                            <span className="text-[10px] font-bold text-white drop-shadow-md" style={{ transform: `rotate(${-rotation}deg)` }}>
                                                {reward.amount}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Center Cap */}
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 bg-yellow-500 rounded-full border-4 border-yellow-200 shadow-lg flex items-center justify-center z-10">
                                <Star className="text-white" fill="white" size={24} />
                            </div>

                            {/* Indicator */}
                            <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-10 bg-red-600 clip-polygon-triangle z-20 shadow-lg transform translate-y-2"></div>
                            <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-red-500 text-4xl">▼</div>
                        </div>

                        {/* Controls */}
                        <div className="w-full text-center h-24 flex flex-col items-center justify-center">
                            {spinResult ? (
                                <div className="animate-in zoom-in duration-300">
                                    <p className="text-slate-400 text-sm font-bold mb-1">YOU WON</p>
                                    <div className="text-3xl font-black text-white drop-shadow-lg mb-2">
                                        {rewardsDoubled ? (
                                            <span className="text-green-400 animate-pulse">
                                                {(spinResult.reward.amount * 2) + " " + spinResult.reward.label.split(' ').slice(1).join(' ')}
                                            </span>
                                        ) : (
                                            spinResult.reward.label
                                        )}
                                    </div>
                                    
                                    {!rewardsDoubled && (
                                        <button
                                            onClick={handleDoubleSpinReward}
                                            className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-sm font-bold py-2 px-4 rounded-xl shadow-lg transition-transform active:scale-95"
                                        >
                                            <Play size={16} className="text-yellow-300" />
                                            Double It!
                                        </button>
                                    )}
                                    {rewardsDoubled && <span className="text-green-400 font-bold text-sm">REWARD DOUBLED!</span>}
                                </div>
                            ) : (
                                <button
                                    onClick={handleSpin}
                                    disabled={isSpinning || !isSpinAvailable()}
                                    className={`w-full max-w-xs py-4 rounded-xl font-black text-xl shadow-xl transition-transform active:scale-95
                                        ${isSpinning || !isSpinAvailable() 
                                            ? 'bg-slate-700 text-slate-500 cursor-not-allowed' 
                                            : 'bg-gradient-to-r from-orange-500 to-red-600 text-white hover:brightness-110'
                                        }
                                    `}
                                >
                                    {isSpinning ? 'SPINNING...' : isSpinAvailable() ? 'SPIN FREE' : 'COME BACK TOMORROW'}
                                </button>
                            )}
                        </div>
                        
                        <button 
                            onClick={() => { setShowWheel(false); setSpinResult(null); setRewardsDoubled(false); }}
                            className="mt-4 text-slate-500 text-sm font-bold hover:text-slate-300"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

            {/* Ultimate Selector Modal */}
            {showUltimates && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md animate-in fade-in">
                    <div className="bg-slate-800 rounded-2xl p-6 w-[95%] max-w-md border border-slate-600 shadow-2xl h-[80vh] flex flex-col">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-2xl font-black text-white tracking-wider">LOADOUT</h2>
                            <button onClick={() => setShowUltimates(false)} className="bg-slate-700 p-2 rounded-lg"><LogOut size={16} /></button>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                            {[UltimateType.MISSILE, UltimateType.MACHINE_GUN, UltimateType.LASER, UltimateType.ORB].map((ult) => {
                                const isUnlocked = user.unlockedUltimates?.includes(ult) || ult === UltimateType.MISSILE;
                                const isSelected = user.selectedUltimate === ult;
                                
                                let icon = <Target size={24} />;
                                let name = "Missile Barrage";
                                let desc = "Launches rockets at random targets.";
                                let color = "from-red-500 to-orange-500";
                                
                                if (ult === UltimateType.MACHINE_GUN) {
                                    icon = <Gamepad2 size={24} />;
                                    name = "Minigun";
                                    desc = "Rapid fire destruction in a line.";
                                    color = "from-blue-500 to-cyan-500";
                                } else if (ult === UltimateType.LASER) {
                                    icon = <Zap size={24} />;
                                    name = "Laser Beam";
                                    desc = "Obliterates a column instantly.";
                                    color = "from-purple-500 to-pink-500";
                                } else if (ult === UltimateType.ORB) {
                                    icon = <Hexagon size={24} />;
                                    name = "Void Orb";
                                    desc = "Creates a massive explosion area.";
                                    color = "from-emerald-500 to-teal-500";
                                }

                                return (
                                    <button
                                        key={ult}
                                        onClick={() => {
                                            if (isUnlocked) {
                                                onSelectUltimate(ult);
                                                audioManager.playSFX('click');
                                            } else {
                                                audioManager.playSFX('error');
                                            }
                                        }}
                                        className={`w-full relative overflow-hidden rounded-xl p-4 border-2 transition-all text-left group
                                            ${isSelected ? 'border-yellow-400 bg-slate-700 ring-2 ring-yellow-400/50' : 'border-slate-700 bg-slate-800'}
                                            ${!isUnlocked ? 'opacity-60 grayscale' : 'hover:bg-slate-750'}
                                        `}
                                    >
                                        <div className="flex items-center gap-4 relative z-10">
                                            <div className={`w-12 h-12 rounded-lg bg-gradient-to-br ${color} flex items-center justify-center shadow-lg`}>
                                                {icon}
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2">
                                                    <h3 className={`font-bold ${isSelected ? 'text-yellow-400' : 'text-white'}`}>{name}</h3>
                                                    {!isUnlocked && <Lock size={12} className="text-slate-400" />}
                                                </div>
                                                <p className="text-xs text-slate-400">{desc}</p>
                                            </div>
                                            {isSelected && <div className="w-4 h-4 rounded-full bg-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.8)]"></div>}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {showDailyModal && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md animate-in fade-in">
                    <div className="bg-slate-900 rounded-3xl p-8 w-[95%] max-w-4xl border border-yellow-500/30 shadow-2xl relative overflow-hidden">
                        {/* Background Glow */}
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-1/2 bg-yellow-500/10 blur-[100px] rounded-full pointer-events-none"></div>

                        <h2 className="text-3xl font-black text-center mb-8 text-transparent bg-clip-text bg-gradient-to-r from-yellow-200 via-yellow-400 to-yellow-600 drop-shadow-sm uppercase tracking-widest">
                            Daily Login Rewards
                        </h2>

                        <div className="flex gap-4 overflow-x-auto pb-4 px-2 snap-x">
                            {[1, 2, 3, 4, 5, 6, 7].map(day => {
                                const currentDay = user.dailyLoginDay || 1;
                                const isClaimed = day < currentDay;
                                const isCurrent = day === currentDay;
                                const isLocked = day > currentDay;
                                
                                // Reward Config
                                let rewardIcon = <Coins className="text-yellow-400" size={32} />;
                                let rewardAmount = "1,000";
                                let rewardLabel = "Coins";
                                let bgGradient = "from-slate-800 to-slate-900";
                                let border = "border-slate-700";

                                if (day === 2) { rewardAmount = "2,000"; }
                                if (day === 3) { rewardIcon = <div className="flex flex-col items-center"><Coins size={24} className="text-yellow-400"/><Gem size={24} className="text-pink-400 -mt-2"/></div>; rewardAmount = "1K + 10"; rewardLabel = "Mixed"; }
                                if (day === 4) { rewardAmount = "3,000"; }
                                if (day === 5) { rewardIcon = <Box className="text-purple-400" size={32} />; rewardAmount = "Mystery"; rewardLabel = "Crate + 5 Gems"; bgGradient = "from-purple-900/50 to-slate-900"; border = "border-purple-500/50"; }
                                if (day === 6) { rewardIcon = <Gem className="text-pink-400" size={32} />; rewardAmount = "50"; rewardLabel = "Gems"; }
                                if (day === 7) { rewardIcon = <Star className="text-yellow-400 fill-yellow-400" size={40} />; rewardAmount = "PREMIUM"; rewardLabel = "Bundle"; bgGradient = "from-yellow-900/50 to-amber-900/20"; border = "border-yellow-500"; }

                                return (
                                    <div 
                                        key={day} 
                                        className={`flex-shrink-0 w-32 h-48 rounded-xl border-2 flex flex-col items-center justify-between p-4 relative group transition-all duration-300
                                            ${isCurrent ? 'scale-110 z-10 border-yellow-400 shadow-[0_0_30px_rgba(250,204,21,0.3)] bg-gradient-to-b from-slate-800 to-slate-900' : 
                                              isClaimed ? 'border-green-500/50 bg-slate-900/80 opacity-60 grayscale' : 
                                              `${border} bg-gradient-to-b ${bgGradient}`}
                                        `}
                                    >
                                        <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Day {day}</div>
                                        
                                        <div className={`flex-1 flex flex-col items-center justify-center gap-2 ${isCurrent ? 'animate-pulse-slow' : ''}`}>
                                            {rewardIcon}
                                            <div className="text-center">
                                                <div className={`font-black text-lg ${isCurrent ? 'text-white' : 'text-slate-200'}`}>{rewardAmount}</div>
                                                <div className="text-[10px] font-bold text-slate-400 uppercase">{rewardLabel}</div>
                                            </div>
                                        </div>

                                        {isClaimed && (
                                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-xl backdrop-blur-[1px]">
                                                <CheckCircle className="text-green-500 w-12 h-12 drop-shadow-lg" />
                                            </div>
                                        )}
                                        
                                        {isLocked && (
                                            <div className="absolute inset-0 bg-black/20 rounded-xl"></div>
                                        )}

                                        {isCurrent && (
                                            <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-yellow-500 text-black text-[10px] font-black px-3 py-1 rounded-full shadow-lg whitespace-nowrap">
                                                READY
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                        
                        <button
                            onClick={handleDailyReward}
                            className="w-full mt-6 bg-gradient-to-r from-yellow-500 to-orange-600 text-white font-black py-4 rounded-2xl shadow-lg hover:brightness-110 active:scale-[0.98] transition-all text-xl uppercase tracking-wider"
                        >
                            CLAIM REWARD
                        </button>
                        
                        <button 
                            onClick={() => setShowDailyModal(false)} 
                            className="mt-4 text-slate-500 text-sm font-bold hover:text-slate-300 w-full"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default HomeView;
