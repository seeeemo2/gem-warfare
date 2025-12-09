import React, { useEffect, useState } from 'react';
import { PartyPopper } from 'lucide-react';

interface HappyHourBannerProps {
    startTime: number;
    durationMs: number;
    isActive: boolean;
}

const HappyHourBanner: React.FC<HappyHourBannerProps> = ({ startTime, durationMs, isActive }) => {
    const [timeLeft, setTimeLeft] = useState('');

    useEffect(() => {
        if (!isActive) return;

        const updateTimer = () => {
            const now = Date.now();
            const endTime = startTime + durationMs;
            const remaining = Math.max(0, endTime - now);

            if (remaining <= 0) {
                setTimeLeft('00:00:00');
                return;
            }

            const h = Math.floor(remaining / 3600000);
            const m = Math.floor((remaining % 3600000) / 60000);
            const s = Math.floor((remaining % 60000) / 1000);
            setTimeLeft(`${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
        };

        updateTimer();
        const interval = setInterval(updateTimer, 1000);
        return () => clearInterval(interval);
    }, [isActive, startTime, durationMs]);

    if (!isActive) return null;

    return (
        <div className="bg-gradient-to-r from-purple-600 via-pink-600 to-purple-600 text-white py-2 px-4 flex items-center justify-center gap-3 animate-pulse shadow-lg sticky top-[60px] z-40 border-b border-white/20">
            <PartyPopper className="w-5 h-5 text-yellow-300 animate-bounce" />
            <div className="flex items-center gap-2">
                <span className="font-black italic text-sm sm:text-base">HAPPY HOUR ACTIVE!</span>
                <span className="text-pink-200 text-xs sm:text-sm font-bold hidden sm:inline">• Boosted Rewards •</span>
            </div>
            <div className="bg-black/30 px-2 py-0.5 rounded font-mono font-bold text-yellow-300 text-sm border border-yellow-300/30">
                {timeLeft}
            </div>
        </div>
    );
};

export default HappyHourBanner;
