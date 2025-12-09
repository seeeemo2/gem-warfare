
import React, { useRef, useEffect } from 'react';
import { UserProgress } from '../types';
import { LEVELS } from '../constants';
import { Lock, Star, ChevronLeft, Play } from 'lucide-react';
import { audioManager } from '../utils/audioManager';

interface StageSelectViewProps {
    user: UserProgress;
    onSelectLevel: (levelId: number) => void;
    onBack: () => void;
}

const StageSelectView: React.FC<StageSelectViewProps> = ({ user, onSelectLevel, onBack }) => {
    const scrollRef = useRef<HTMLDivElement>(null);

    // Auto scroll to current level
    useEffect(() => {
        if (scrollRef.current) {
            // Find the element for the current level
            const currentLevelIdx = Math.min(user.maxMapLevel - 1, LEVELS.length - 1);
            // Simple estimation: row height approx 100px, 4 cols
            // But better to rely on scrollIntoView if we could target the element
            // For now, just scroll to bottom if high level, or calculate roughly
        }
    }, [user.maxMapLevel]);

    const handleSelect = (id: number, isLocked: boolean) => {
        if (isLocked) {
            audioManager.playSFX('error');
            // You might want to show a toast here, for now we'll use a simple shake effect or rely on UI visual cues
            alert("Complete previous level to unlock this stage!");
            return;
        }
        
        audioManager.playSFX('click');
        onSelectLevel(id);
    }

    const handleBack = () => {
        audioManager.playSFX('click');
        onBack();
    }

    if (!LEVELS || LEVELS.length === 0) {
        return <div className="flex-1 flex items-center justify-center text-white">No levels loaded.</div>;
    }

    return (
        <div className="flex-1 flex flex-col min-h-0 bg-slate-900 relative w-full h-full font-fredoka">
            {/* Header */}
            <div className="absolute top-0 left-0 right-0 z-20 bg-slate-900/90 backdrop-blur-md border-b border-slate-700 p-4 flex items-center justify-between shadow-lg">
                <button 
                    onClick={handleBack} 
                    className="bg-slate-800 p-2 rounded-xl text-slate-200 hover:bg-slate-700 transition-all border border-slate-600 hover:scale-105 active:scale-95"
                >
                    <ChevronLeft size={24} strokeWidth={3} />
                </button>
                
                <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-white tracking-wider uppercase drop-shadow-md">
                    Select Stage
                </h2>
                
                <div className="w-10"></div> {/* Spacer for balance */}
            </div>

            {/* Background Ambient */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-20 left-[-10%] w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl"></div>
                <div className="absolute bottom-20 right-[-10%] w-96 h-96 bg-purple-600/10 rounded-full blur-3xl"></div>
            </div>

            {/* Scrollable Grid */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 pt-24 pb-20 relative no-scrollbar w-full custom-scrollbar">
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-4 max-w-5xl mx-auto">
                    {LEVELS.map((level) => {
                        const isLocked = level.id > user.maxMapLevel;
                        const isCurrent = level.id === user.maxMapLevel;
                        const isCompleted = level.id < user.maxMapLevel;
                        const isBoss = level.id % 20 === 0; // Every 20 levels is a boss

                        // Get stars earned for this specific level
                        const starsForThisLevel = user.levelStars?.[level.id] || 0;

                        return (
                            <div key={level.id} className="flex flex-col items-center">
                                <button
                                    onClick={() => handleSelect(level.id, isLocked)}
                                    className={`
                                        relative w-full aspect-square rounded-2xl flex flex-col items-center justify-center transition-all duration-200 group
                                        ${isLocked
                                            ? 'bg-slate-800 border-2 border-slate-700 text-slate-600 shadow-none cursor-not-allowed opacity-70'
                                            : isCurrent
                                                ? 'bg-gradient-to-br from-indigo-500 to-blue-600 border-b-4 border-blue-800 text-white shadow-[0_0_15px_rgba(79,70,229,0.5)] scale-105 ring-2 ring-indigo-400 ring-offset-2 ring-offset-slate-900 z-10'
                                                : isBoss
                                                    ? 'bg-gradient-to-br from-red-500 to-rose-600 border-b-4 border-rose-800 text-white shadow-lg hover:-translate-y-1 hover:brightness-110 active:border-b-0 active:translate-y-1'
                                                    : 'bg-slate-700 border-b-4 border-slate-900 text-slate-300 shadow-md hover:bg-slate-600 hover:-translate-y-1 hover:text-white active:border-b-0 active:translate-y-1'
                                        }
                                    `}
                                >
                                    {isCurrent && !isLocked && (
                                        <div className="absolute -top-2 -right-2">
                                            <span className="flex h-4 w-4 relative">
                                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
                                                <span className="relative inline-flex rounded-full h-4 w-4 bg-sky-500"></span>
                                            </span>
                                        </div>
                                    )}

                                    <span className={`text-2xl font-black ${isLocked ? 'opacity-50' : 'drop-shadow-md'}`}>
                                        {isLocked ? <Lock size={24} /> : level.id}
                                    </span>

                                    {/* Stars Display */}
                                    {!isLocked && (
                                        <div className="absolute -bottom-3 flex gap-0.5 bg-slate-900/80 px-2 py-0.5 rounded-full border border-white/10 shadow-sm backdrop-blur-sm">
                                            {[1, 2, 3].map(s => (
                                                <Star
                                                    key={s}
                                                    size={10}
                                                    className={`transform transition-all ${
                                                        s <= starsForThisLevel 
                                                            ? "fill-yellow-400 text-yellow-400 scale-110" 
                                                            : "text-slate-600 scale-90"
                                                    }`}
                                                />
                                            ))}
                                        </div>
                                    )}

                                    {/* Boss Badge */}
                                    {isBoss && !isLocked && (
                                        <div className="absolute -top-2 left-1/2 -translate-x-1/2 bg-red-600 text-[8px] font-black px-2 py-0.5 rounded-sm border border-red-400 shadow-sm">
                                            BOSS
                                        </div>
                                    )}
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default StageSelectView;
