import React, { useEffect, useState } from 'react';
import { X, Trophy, Loader, Gift, Timer } from 'lucide-react';
import { getDailyLeaderboard, getDailyUserRank, resetDailyScore } from '../utils/supabaseClient';
import { LeaderboardEntry, UserProgress } from '../types';
import { audioManager } from '../utils/audioManager';
import { supabase } from '../utils/supabaseClient';

interface LeaderboardModalProps {
    isOpen: boolean;
    onClose: () => void;
    user: UserProgress;
    onUpdateUser: (user: UserProgress) => void;
}

const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ isOpen, onClose, user, onUpdateUser }) => {
    const [userRank, setUserRank] = useState<{ rank: number, score: number } | null>(null);
    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [claiming, setClaiming] = useState(false);

    // Date management
    const [viewDate, setViewDate] = useState<string>(''); // YYYY-MM-DD
    const [yesterdayRank, setYesterdayRank] = useState<{ rank: number, score: number } | null>(null);
    const [countdown, setCountdown] = useState<string>('');

    // Helper: Get local YYYY-MM-DD
    const getLocalDate = (offsetDays: number = 0) => {
        const date = new Date();
        date.setDate(date.getDate() + offsetDays);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    const today = getLocalDate(0);
    const yesterday = getLocalDate(-1);

    useEffect(() => {
        if (isOpen) {
            setViewDate(today);
            refreshLeaderboard(today);
            checkYesterdayReward();

            // Start Countdown Timer
            const updateTimer = () => {
                const now = new Date();
                const midnight = new Date();
                midnight.setHours(24, 0, 0, 0); // Next midnight
                const diff = midnight.getTime() - now.getTime();

                if (diff <= 0) {
                    setCountdown("00:00:00");
                } else {
                    const h = Math.floor(diff / (1000 * 60 * 60)).toString().padStart(2, '0');
                    const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)).toString().padStart(2, '0');
                    const s = Math.floor((diff % (1000 * 60)) / 1000).toString().padStart(2, '0');
                    setCountdown(`${h}:${m}:${s}`);
                }
            };

            updateTimer();
            const interval = setInterval(updateTimer, 1000);
            return () => clearInterval(interval);
        }
    }, [isOpen]);

    const refreshLeaderboard = async (dateStr: string) => {
        setLoading(true);
        const data = await getDailyLeaderboard(dateStr);
        setEntries(data);

        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
            const rankData = await getDailyUserRank(session.user.id, dateStr);
            setUserRank(rankData);
        }
        setLoading(false);
    };

    const checkYesterdayReward = async () => {
        // Only check if we haven't claimed for strictly "yesterday" local date.
        // lastDailyRewardDate stores the DATE string of the reward claimed.
        if (user.lastDailyRewardDate === yesterday) return;

        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
            const rankData = await getDailyUserRank(session.user.id, yesterday);
            // Only show if rank <= 10 or whatever the rule is? 
            // User request: "When receiving... players sorted again" implies daily cycle.
            // If they have a rank yesterday, let them see it.
            if (rankData) {
                setYesterdayRank(rankData);
            }
        }
    };

    const getDailyReward = (rank: number) => {
        if (rank === 1) return { gems: 100, coins: 5000 };
        if (rank === 2) return { gems: 75, coins: 4000 };
        if (rank === 3) return { gems: 50, coins: 3000 };
        if (rank >= 4 && rank <= 10) return { gems: 25, coins: 1500 };
        return null;
    };

    const handleClaimReward = () => {
        if (!yesterdayRank || claiming) return;

        setClaiming(true);
        const reward = getDailyReward(yesterdayRank.rank);

        if (reward) {
            const updated = { ...user };
            updated.coins += reward.coins;
            updated.gems += reward.gems;
            updated.lastDailyRewardDate = yesterday;
            onUpdateUser(updated);
            audioManager.playSFX('level_complete');

            // Reset score for the claimed day so it doesn't persist
            resetDailyScore(user.user_id, yesterday);
        } else {
            // Even if no reward, mark as seen
            const updated = { ...user };
            updated.lastDailyRewardDate = yesterday;
            onUpdateUser(updated);
            audioManager.playSFX('game_over');
        }

        // RESET View for the new day
        setYesterdayRank(null);
        setClaiming(false);

        // Force refresh to ensure we see "Today's" empty/new state
        // If we just claimed yesterday, we are likely in the new day.
        refreshLeaderboard(today);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-slate-800 w-[90%] max-w-md rounded-2xl shadow-2xl border border-slate-700 flex flex-col max-h-[80vh]">
                {/* Header */}
                <div className="bg-slate-900/50 p-4 flex justify-between items-center border-b border-slate-700">
                    <div className="flex items-center gap-3">
                        <Trophy size={28} className="text-yellow-400" />
                        <div>
                            <h2 className="text-xl font-bold uppercase tracking-wider leading-none text-white">Daily Leaderboard</h2>
                            <div className="flex items-center gap-1.5 mt-1">
                                <Timer size={12} className="text-indigo-400" />
                                <span className="text-xs text-indigo-300 font-mono tracking-wide">
                                    Resets in: <span className="text-white font-bold">{countdown}</span>
                                </span>
                            </div>
                        </div>
                    </div>
                    <button
                        onClick={() => { audioManager.playSFX('click'); onClose(); }}
                        className="p-1 hover:bg-slate-700 rounded-full text-slate-400 hover:text-white transition-colors"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* YESTERDAY'S REWARD CLAIM PANEL */}
                {/* This only shows if we have a rank for yesterday AND haven't claimed it yet */}
                {yesterdayRank && user.lastDailyRewardDate !== yesterday && (
                    <div className="bg-gradient-to-r from-indigo-900 via-purple-900 to-indigo-900 p-1 animate-in slide-in-from-top-4 duration-500">
                        <div className="bg-slate-900/40 backdrop-blur-sm p-4 rounded flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <h3 className="text-white font-bold flex items-center gap-2 text-sm">
                                    <Gift size={16} className="text-yellow-400 animate-bounce" />
                                    Yesterday's Rank Reward
                                </h3>
                                <div className="text-xs px-2 py-0.5 rounded bg-yellow-500/20 text-yellow-300 border border-yellow-500/30">
                                    Rank #{yesterdayRank.rank}
                                </div>
                            </div>

                            {yesterdayRank.rank <= 10 ? (
                                <div className="flex items-center justify-between bg-black/40 p-3 rounded border border-white/5">
                                    <div className="flex flex-col">
                                        <span className="text-yellow-400 font-bold text-lg leading-tight">
                                            {getDailyReward(yesterdayRank.rank)?.coins} Coins
                                        </span>
                                        <span className="text-pink-400 font-bold text-sm leading-tight">
                                            +{getDailyReward(yesterdayRank.rank)?.gems} Gems
                                        </span>
                                    </div>
                                    <button
                                        onClick={handleClaimReward}
                                        disabled={claiming}
                                        className="bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-6 rounded-lg shadow-lg active:scale-95 transition-all text-sm animate-pulse"
                                    >
                                        {claiming ? '...' : 'CLAIM'}
                                    </button>
                                </div>
                            ) : (
                                <div className="text-center py-2 bg-black/20 rounded">
                                    <p className="text-slate-400 text-xs mb-2">You ranked #{yesterdayRank.rank}. Reach Top 10 to earn rewards!</p>
                                    <button
                                        onClick={handleClaimReward}
                                        className="text-xs text-slate-500 hover:text-slate-300 underline"
                                    >
                                        Dismiss
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Current User Rank Bar (Today) */}
                {userRank ? (
                    <div className="bg-indigo-900/20 p-3 border-b border-indigo-500/10 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center font-bold text-white shadow-lg text-sm">
                                #{userRank.rank}
                            </div>
                            <span className="text-indigo-200 text-sm font-medium">Your Current Rank</span>
                        </div>
                        <div className="text-green-400 font-bold font-mono">
                            {userRank.score.toLocaleString()} <span className="text-[10px] text-green-600 uppercase ml-0.5">PTS</span>
                        </div>
                    </div>
                ) : (
                    <div className="bg-slate-800/50 p-3 text-center text-slate-500 text-xs italic border-b border-slate-700">
                        Play a level to join today's leaderboard!
                    </div>
                )}

                {/* Leaderboard List (Today) */}
                <div className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-slate-900/30">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center h-40 text-slate-400 gap-2">
                            <Loader className="animate-spin text-indigo-500" size={24} />
                            <span className="text-xs">Loading Ranks...</span>
                        </div>
                    ) : entries.length === 0 ? (
                        <div className="text-center text-slate-500 py-10 flex flex-col gap-2 opacity-60">
                            <Trophy size={40} className="mx-auto mb-2 opacity-30" />
                            <span className="text-sm font-medium">No players yet today.</span>
                            <span className="text-xs">Be the first to score!</span>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {entries.map((entry, index) => {
                                const isCurrentUser = entry.user_id === user.user_id;
                                let rankColor = "text-slate-400";
                                let rankBg = "bg-slate-800";
                                let borderClass = "border-slate-800";

                                if (index === 0) {
                                    rankColor = "text-yellow-400";
                                    rankBg = "bg-yellow-500/10";
                                    borderClass = "border-yellow-500/20";
                                }
                                if (index === 1) {
                                    rankColor = "text-slate-300";
                                    rankBg = "bg-slate-400/10";
                                    borderClass = "border-slate-400/20";
                                }
                                if (index === 2) {
                                    rankColor = "text-amber-600";
                                    rankBg = "bg-orange-500/10";
                                    borderClass = "border-orange-500/20";
                                }

                                if (isCurrentUser) {
                                    borderClass = "border-indigo-500";
                                    rankBg = "bg-indigo-500/10";
                                }

                                return (
                                    <div
                                        key={index}
                                        className={`flex items-center p-2.5 rounded-lg border ${borderClass} ${rankBg} transition-all`}
                                    >
                                        <div className={`font-bold w-8 text-center text-base ${rankColor}`}>
                                            #{index + 1}
                                        </div>
                                        <div className="flex-1 px-3">
                                            <div className="font-bold text-slate-200 text-sm truncate max-w-[120px]">{entry.username}</div>
                                        </div>
                                        <div className="font-mono text-green-400 font-bold text-sm">
                                            {entry.score.toLocaleString()}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default LeaderboardModal;
