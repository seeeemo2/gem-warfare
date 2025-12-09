import React, { useRef, useEffect } from 'react';
import { UserProgress } from '../types';
import { Lock, Check, ChevronLeft, Crown, Ticket, Clock, Star, Gift, Zap } from 'lucide-react';
import { BP_MAX_LEVEL, BP_XP_PER_LEVEL, getBattlePassReward } from '../constants';
import { audioManager } from '../utils/audioManager';

interface BattlePassViewProps {
    user: UserProgress;
    onBack: () => void;
    onClaimReward: (level: number, type: 'free' | 'premium') => void;
    onBuyPremium: () => void;
    onBuyPremiumWithGems: () => void;
    onOpenMissions: () => void;
}

const BattlePassView: React.FC<BattlePassViewProps> = ({ user, onBack, onClaimReward, onBuyPremium, onBuyPremiumWithGems, onOpenMissions }) => {
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // Auto-scroll to current level
        if (scrollRef.current) {
            const cardWidth = 160; // Slightly wider
            const screenCenter = window.innerWidth / 2;
            const targetPos = (user.bpLevel - 1) * cardWidth;
            scrollRef.current.scrollLeft = targetPos - screenCenter + (cardWidth / 2);
        }
    }, [user.bpLevel]);

    const renderLevelColumn = (level: number) => {
        const rewards = getBattlePassReward(level, user.user_id || 'guest');
        const isCurrentLevel = level === user.bpLevel;
        const isPassed = level < user.bpLevel;
        const isUnlocked = level <= user.bpLevel;

        const isFreeClaimed = user.bpClaimedFree.includes(level);
        const isPremiumClaimed = user.bpClaimedPremium.includes(level);

        const canClaimFree = isUnlocked && !isFreeClaimed;
        const canClaimPremium = isUnlocked && user.isPremiumPass && !isPremiumClaimed;

        const isMilestone = level % 10 === 0;

        // Dynamic Styling
        const nodeSize = isMilestone ? "w-12 h-12" : "w-8 h-8";
        const connectorColor = isPassed ? "bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]" : "bg-slate-700";

        // Card Base Styles
        const cardBase = "relative flex flex-col items-center justify-center border border-slate-700/50 backdrop-blur-md transition-all duration-300 rounded-2xl overflow-hidden";
        const standardCard = "w-40 h-48 bg-slate-800/60 hover:bg-slate-800";
        const milestoneCard = "w-44 h-56 bg-gradient-to-b from-slate-800 to-indigo-950 border-indigo-500/30 ring-1 ring-indigo-500/50";

        // Use separate styles for free/premium to differentiate slightly
        const freeCardClass = isMilestone ? milestoneCard : standardCard;
        const premiumCardClass = isMilestone ? "w-44 h-56 bg-gradient-to-b from-slate-800 to-amber-950 border-amber-500/30 ring-1 ring-amber-500/50" : standardCard;

        return (
            <div key={level} className="flex flex-col gap-6 items-center min-w-[160px] snap-center group relative z-10 p-4">

                {/* Free Track (Top) */}
                <div className={`${cardBase} ${freeCardClass} ${isPassed ? 'opacity-70 grayscale-[0.3]' : ''} ${isCurrentLevel ? 'scale-105 shadow-xl shadow-indigo-500/20 ring-2 ring-indigo-400' : ''}`}>
                    <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-blue-400 to-transparent opacity-50"></div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Free</span>

                    <div className="relative group-hover:scale-110 transition-transform duration-300">
                        <img src={rewards.free.img} className={`object-contain drop-shadow-lg ${isMilestone ? 'w-24 h-24' : 'w-16 h-16'}`} />
                        {canClaimFree && <div className="absolute inset-0 bg-white/30 rounded-full animate-ping opacity-20"></div>}
                    </div>

                    <span className="text-xs font-bold text-white mt-2 text-center px-2 line-clamp-1">{rewards.free.label}</span>

                    {/* Claim Button / Status */}
                    <div className="mt-3 h-10 flex items-center justify-center w-full">
                        {isFreeClaimed ? (
                            <div className="flex items-center gap-1 text-green-400 font-bold text-xs bg-black/40 px-3 py-1.5 rounded-full border border-green-500/20">
                                <Check size={16} strokeWidth={3} /> CLAIMED
                            </div>
                        ) : canClaimFree ? (
                            <button
                                onClick={() => onClaimReward(level, 'free')}
                                className="bg-green-500 hover:bg-green-400 text-white text-sm font-bold px-6 py-2 rounded-full shadow-[0_4px_0_#14532d] active:shadow-none active:translate-y-1 transition-all animate-bounce"
                            >
                                CLAIM
                            </button>
                        ) : !isUnlocked && (
                            <Lock size={20} className="text-slate-600" />
                        )}
                    </div>
                </div>

                {/* Central Path / Level Node */}
                <div className="relative flex items-center justify-center w-full h-12">
                    {/* Connecting Line */}
                    <div className={`absolute top-1/2 left-[-50%] right-[-50%] h-1.5 -translate-y-1/2 ${connectorColor} z-0`}></div>

                    {/* Level Node */}
                    <div className={`relative z-10 rounded-full flex items-center justify-center font-black border-4 transition-all duration-300
                        ${nodeSize}
                        ${isCurrentLevel
                            ? 'bg-white border-indigo-500 text-indigo-600 shadow-[0_0_20px_rgba(99,102,241,0.8)] scale-110'
                            : isPassed
                                ? 'bg-indigo-500 border-indigo-400 text-indigo-100'
                                : 'bg-slate-800 border-slate-600 text-slate-500'}
                    `}>
                        {level}
                        {isCurrentLevel && <div className="absolute inset-0 rounded-full border-2 border-white animate-ping opacity-50"></div>}
                    </div>
                </div>

                {/* Premium Track (Bottom) */}
                <div className={`${cardBase} ${premiumCardClass} ${isPassed ? 'opacity-70 grayscale-[0.3]' : ''} ${isCurrentLevel ? 'scale-105 shadow-xl shadow-amber-500/20 ring-2 ring-amber-400' : ''}`}>
                    <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent opacity-50"></div>
                    <div className="flex items-center gap-1 mb-2">
                        <Crown size={12} className="text-amber-400 fill-amber-400" />
                        <span className="text-[10px] font-bold text-amber-200 uppercase tracking-widest">VIP</span>
                    </div>

                    <div className="relative group-hover:scale-110 transition-transform duration-300">
                        <img src={rewards.premium.img} className={`object-contain drop-shadow-lg ${isMilestone ? 'w-20 h-20' : 'w-14 h-14'}`} />
                        {/* Shine Effect */}
                        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/40 to-transparent -translate-x-[200%] group-hover:translate-x-[200%] transition-transform duration-1000 w-[200%] h-full skew-x-12"></div>
                    </div>

                    <span className="text-xs font-bold text-amber-100 mt-2 text-center px-2 line-clamp-1">{rewards.premium.label}</span>

                    {/* Claim Button / Status */}
                    <div className="mt-2 h-8 flex items-center justify-center w-full">
                        {isPremiumClaimed ? (
                            <div className="flex items-center gap-1 text-amber-500 font-bold text-xs bg-black/40 px-3 py-1 rounded-full">
                                <Check size={14} strokeWidth={3} /> CLAIMED
                            </div>
                        ) : canClaimPremium ? (
                            <button
                                onClick={() => onClaimReward(level, 'premium')}
                                className="bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-white text-xs font-bold px-4 py-1.5 rounded-full shadow-[0_4px_0_#7c2d12] active:shadow-none active:translate-y-1 transition-all animate-bounce"
                            >
                                CLAIM
                            </button>
                        ) : (
                            <div className="relative">
                                <Lock size={16} className={`${user.isPremiumPass ? 'text-slate-600' : 'text-amber-500/50'}`} />
                            </div>
                        )}
                    </div>

                    {/* Locked Overlay for Non-Premium */}
                    {!user.isPremiumPass && (
                        <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px] flex flex-col items-center justify-center z-20 text-center p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Crown size={24} className="text-amber-400 mb-1" />
                            <span className="text-[10px] font-bold text-amber-200 uppercase">Premium Only</span>
                        </div>
                    )}
                </div>

            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col h-full bg-slate-950 text-white overflow-hidden font-fredoka relative selection:bg-indigo-500/30">

            {/* Animated Background */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/30 via-slate-950 to-slate-950"></div>
                <div className="absolute -top-40 -right-40 w-96 h-96 bg-purple-600/20 rounded-full blur-3xl animate-pulse"></div>
                <div className="absolute bottom-0 left-20 w-72 h-72 bg-blue-600/10 rounded-full blur-3xl"></div>
                {/* Grid Pattern */}
                <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-5"></div>
            </div>

            {/* --- TOP HEADER --- */}
            <header className="relative z-30 bg-slate-900/80 backdrop-blur-xl border-b border-indigo-500/20 px-4 py-3 pt-[max(12px,env(safe-area-inset-top))] shadow-2xl flex items-center justify-between">
                <button onClick={() => { audioManager.playSFX('click'); onBack(); }} className="p-2 bg-slate-800 rounded-xl hover:bg-slate-700 hover:scale-105 active:scale-95 transition-all border border-slate-700 text-slate-300">
                    <ChevronLeft size={24} strokeWidth={3} />
                </button>

                <div className="flex flex-col items-center">
                    <h1 className="text-2xl font-black italic tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 via-white to-indigo-300 drop-shadow-[0_2px_10px_rgba(99,102,241,0.5)]">
                        BATTLE PASS
                    </h1>
                    <div className="bg-black/40 backdrop-blur-sm px-3 py-1 rounded-full border border-white/5 flex items-center gap-2 mt-1">
                        <Clock size={12} className="text-amber-400 animate-pulse" />
                        <span className="text-[10px] font-bold text-amber-100 tracking-wider">SEASON ENDS IN 12 DAYS</span>
                    </div>
                </div>

                {/* Right Placeholder / Missions Button? */}
                <button
                    onClick={() => { audioManager.playSFX('click'); onOpenMissions(); }}
                    className="p-2 bg-indigo-600 rounded-xl hover:bg-indigo-500 hover:scale-105 active:scale-95 transition-all border-b-4 border-indigo-800 text-white shadow-lg"
                >
                    <Ticket size={24} fill="currentColor" className="text-white/90" />
                </button>
            </header>

            {/* --- DASHBOARD / PROGRESS SECTION --- */}
            <div className="relative z-20 p-6 bg-slate-900/50 backdrop-blur-sm border-b border-white/5">
                <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center gap-6">

                    {/* Level Hexagon */}
                    <div className="relative shrink-0 group cursor-default">
                        <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 rounded-2xl rotate-45 animate-[spin_10s_linear_infinite] opacity-50 blur-sm absolute inset-0"></div>
                        <div className="relative w-20 h-20 bg-slate-900 rounded-2xl rotate-45 border-4 border-indigo-500 flex items-center justify-center shadow-2xl shadow-indigo-500/20">
                            <div className="-rotate-45 flex flex-col items-center justify-center">
                                <span className="text-[10px] font-bold text-indigo-300 uppercase">Level</span>
                                <span className="text-3xl font-black text-white leading-none">{user.bpLevel}</span>
                            </div>
                        </div>
                    </div>

                    {/* Progress Bar Info */}
                    <div className="flex-1 w-full space-y-2">
                        <div className="flex justify-between items-end px-1">
                            <span className="text-sm font-bold text-indigo-200 flex items-center gap-2">
                                <Zap size={14} className="text-yellow-400 fill-yellow-400" />
                                {user.bpXp} <span className="text-slate-500 font-normal">/</span> {BP_XP_PER_LEVEL} XP
                            </span>
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Next Reward</span>
                        </div>

                        <div className="h-6 bg-slate-950 rounded-full border border-slate-700/50 relative overflow-hidden shadow-inner">
                            {/* Background Stripes */}
                            <div className="absolute inset-0 opacity-20 bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,#000_10px,#000_20px)]"></div>

                            {/* Fill */}
                            <div
                                className="h-full bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 relative overflow-hidden transition-all duration-1000 ease-out flex items-center justify-end px-2"
                                style={{ width: `${Math.min(100, (user.bpXp / BP_XP_PER_LEVEL) * 100)}%` }}
                            >
                                <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent"></div>
                                <div className="w-1 h-full bg-white/50 blur-[2px]"></div>
                            </div>
                        </div>
                    </div>

                    {/* Premium Call to Action (if not premium) */}
                    {!user.isPremiumPass ? (
                        <div className="w-full md:w-auto bg-gradient-to-r from-amber-600 to-orange-600 p-0.5 rounded-xl shadow-lg shadow-orange-900/50 animate-[pulse_3s_ease-in-out_infinite]">
                            <div className="bg-slate-900 rounded-[10px] p-3 flex items-center gap-4">
                                <div className="bg-amber-500/20 p-2 rounded-lg">
                                    <Crown size={24} className="text-amber-400 fill-amber-400" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-amber-100 text-sm">Unlock Premium</h3>
                                    <div className="flex gap-2 mt-1">
                                        <button onClick={onBuyPremiumWithGems} className="text-[10px] font-black bg-purple-600 hover:bg-purple-500 text-white px-3 py-1.5 rounded-lg transition-colors w-full">
                                            750 GEMS
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="px-4 py-2 bg-gradient-to-r from-indigo-500/20 to-purple-500/20 border border-indigo-500/50 rounded-xl flex items-center gap-2">
                            <Crown size={20} className="text-yellow-400 fill-yellow-400 drop-shadow-md" />
                            <span className="font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-200 to-white text-sm tracking-wide">VIP ACTIVE</span>
                        </div>
                    )}

                </div>
            </div>

            {/* --- SCROLLABLE REWARDS TRACK --- */}
            <div
                ref={scrollRef}
                className="flex-1 overflow-x-auto overflow-y-hidden relative snap-x snap-mandatory scroll-smooth custom-scrollbar pt-8 pb-20"
            >
                <div className="flex px-[50vw] gap-0 items-center">
                    {Array.from({ length: BP_MAX_LEVEL }, (_, i) => i + 1).map(level => renderLevelColumn(level))}
                </div>
            </div>

            {/* Scroll Hints / Vignette */}
            <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-slate-950 to-transparent pointer-events-none z-20"></div>
            <div className="absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-slate-950 to-transparent pointer-events-none z-20"></div>

        </div>
    );
};

export default BattlePassView;
