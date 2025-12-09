import React, { useEffect, useState } from 'react';
import { Zap, ChevronRight } from 'lucide-react';

interface LevelRushNotificationProps {
    onClose: () => void;
    onGoToShop: () => void;
}

const LevelRushNotification: React.FC<LevelRushNotificationProps> = ({ onClose, onGoToShop }) => {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        // Slide in
        const timerIn = setTimeout(() => setIsVisible(true), 100);
        
        // Auto dismiss after 5 seconds
        const timerOut = setTimeout(() => {
            setIsVisible(false);
            setTimeout(onClose, 300); // Wait for slide out animation
        }, 5000);

        return () => {
            clearTimeout(timerIn);
            clearTimeout(timerOut);
        };
    }, [onClose]);

    return (
        <div 
            className={`fixed top-24 left-1/2 transform -translate-x-1/2 z-[9999] transition-all duration-500 ease-out ${isVisible ? 'translate-y-0 opacity-100' : '-translate-y-10 opacity-0'}`}
            onClick={onGoToShop}
        >
            <div className="bg-gradient-to-r from-indigo-900 to-slate-900 border-2 border-cyan-400 shadow-[0_0_30px_rgba(34,211,238,0.5)] rounded-full px-6 py-3 flex items-center gap-4 cursor-pointer hover:scale-105 transition-transform">
                <div className="bg-cyan-500 p-2 rounded-full animate-pulse">
                    <Zap className="text-white w-6 h-6 fill-current" />
                </div>
                <div className="flex flex-col">
                    <h3 className="text-white font-black italic text-lg leading-tight">LEVEL RUSH!</h3>
                    <p className="text-cyan-300 text-xs font-bold">Special Offer Available Now!</p>
                </div>
                <ChevronRight className="text-white/50 w-5 h-5 ml-2" />
            </div>
        </div>
    );
};

export default LevelRushNotification;
