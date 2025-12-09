
import React, { useRef, useEffect } from 'react';
import { ViewState, UserProgress } from '../types';
import { LEVELS } from '../constants';
import { Lock, Star, ChevronLeft } from 'lucide-react';
import { audioManager } from '../utils/audioManager';

interface WorldMapViewProps {
    user: UserProgress;
    onSelectLevel: (levelId: number) => void;
    onBack: () => void;
}

const WorldMapView: React.FC<WorldMapViewProps> = ({ user, onSelectLevel, onBack }) => {
    const scrollRef = useRef<HTMLDivElement>(null);

    // Auto scroll to current level
    useEffect(() => {
        if (scrollRef.current) {
            const maxLevelIndex = Math.min(user.maxMapLevel - 1, LEVELS.length - 1);
            // Implement smooth scroll or just let it be
        }
    }, [user.maxMapLevel]);

    const handleSelect = (id: number) => {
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
        <div className="flex-1 flex flex-col min-h-0 bg-slate-900 relative w-full">
            <div className="absolute top-4 left-4 z-20">
                <button onClick={handleBack} className="bg-slate-800/80 p-2 rounded-full text-white hover:bg-slate-700 transition-colors border border-slate-700">
                    <ChevronLeft />
                </button>
            </div>

            <div ref={scrollRef} className="flex-1 overflow-y-auto p-8 relative no-scrollbar w-full">
                <div className="flex flex-col items-center space-y-8 pb-10">
                    <h2 className="text-2xl font-bold text-indigo-300 mb-4 sticky top-0 bg-slate-900/90 py-2 w-full text-center z-10 backdrop-blur-sm">World Map</h2>

                    {LEVELS.map((level) => {
                        const isLocked = level.id > user.maxMapLevel;
                        const isBoss = level.id % 20 === 0;

                        // Get stars earned for this specific level
                        const starsForThisLevel = user.levelStars?.[level.id] || 0;

                        // Zig zag pattern logic
                        const offset = (level.id % 2 === 0) ? 'translate-x-8' : '-translate-x-8';

                        return (
                            <div key={level.id} className={`relative flex flex-col items-center ${offset}`}>
                                {level.id > 1 && (
                                    <div className="absolute -top-8 w-1 h-8 bg-slate-700 -z-10 opacity-50"></div>
                                )}
                                <button
                                    disabled={isLocked}
                                    onClick={() => handleSelect(level.id)}
                                    className={`
                                        w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold border-b-4 transition-all
                                        ${isLocked
                                            ? 'bg-slate-700 border-slate-800 text-slate-500 cursor-not-allowed'
                                            : isBoss
                                                ? 'bg-red-500 border-red-700 text-white shadow-red-500/50 shadow-lg scale-110 active:scale-100'
                                                : 'bg-indigo-500 border-indigo-700 text-white shadow-indigo-500/50 shadow-lg hover:-translate-y-1 hover:brightness-110 active:translate-y-0 active:scale-95'
                                        }
                                    `}
                                >
                                    {isLocked ? <Lock size={20} /> : level.id}
                                </button>

                                {!isLocked && (
                                    <div className="flex gap-0.5 mt-1">
                                        {[1, 2, 3].map(s => (
                                            <Star
                                                key={s}
                                                size={12}
                                                className={s <= starsForThisLevel ? "fill-yellow-400 text-yellow-400 drop-shadow-sm" : "text-slate-600"}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default WorldMapView;
