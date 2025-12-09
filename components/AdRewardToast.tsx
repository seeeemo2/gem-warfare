import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

interface AdRewardToastProps {
    rewards: {
        xp?: number;
        gold?: number;
        boosters?: { [key: string]: number };
    };
    isHappyHour: boolean;
    onClose: () => void;
}

const AdRewardToast: React.FC<AdRewardToastProps> = ({ rewards, isHappyHour, onClose }) => {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        setIsVisible(true);
        const timer = setTimeout(() => {
            setIsVisible(false);
            setTimeout(onClose, 300);
        }, 3000);
        return () => clearTimeout(timer);
    }, [onClose]);

    const boosterNames: Record<string, string> = {
        'BOMB': 'Bomb',
        'ELECTRIC': 'Lightning',
        'COLOR_DRAIN': 'Color Bomb',
        'HAMMER': 'Hammer',
        'SHUFFLE': 'Shuffle'
    };

    return (
        <div className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[10000] transition-all duration-300 ${isVisible ? 'scale-100 opacity-100' : 'scale-90 opacity-0'}`}>
            <div className={`
                ${isHappyHour ? 'bg-gradient-to-br from-purple-600 to-pink-600 border-4 border-yellow-400' : 'bg-slate-800 border-2 border-slate-600'}
                rounded-2xl p-6 shadow-2xl min-w-[300px] text-center
            `}>
                <h3 className={`text-2xl font-black mb-4 ${isHappyHour ? 'text-yellow-300 italic drop-shadow-md' : 'text-white'}`}>
                    {isHappyHour ? 'HAPPY HOUR REWARDS!' : 'REWARDS DOUBLED!'}
                </h3>

                <div className="space-y-2">
                    {rewards.gold && (
                        <div className="flex items-center justify-between bg-black/20 p-2 rounded-lg">
                            <span className="text-slate-200 font-bold">Gold</span>
                            <span className="text-yellow-400 font-black">+{rewards.gold}</span>
                        </div>
                    )}
                    {rewards.xp && (
                        <div className="flex items-center justify-between bg-black/20 p-2 rounded-lg">
                            <span className="text-slate-200 font-bold">XP</span>
                            <span className="text-blue-400 font-black">+{rewards.xp}</span>
                        </div>
                    )}
                    {rewards.boosters && Object.entries(rewards.boosters).map(([type, count]) => (
                        <div key={type} className="flex items-center justify-between bg-black/20 p-2 rounded-lg animate-pulse">
                            <div className="flex items-center gap-2">
                                <Sparkles size={16} className={isHappyHour ? "text-yellow-300" : "text-white"} />
                                <span className={`${isHappyHour ? 'text-yellow-100' : 'text-slate-200'} font-bold`}>
                                    {boosterNames[type] || type}
                                </span>
                            </div>
                            <span className="text-green-400 font-black">+{count}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default AdRewardToast;
