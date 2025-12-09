import React, { useEffect, useState } from 'react';
import { Trophy, X, Sparkles } from 'lucide-react';
import { POWERUP_IMAGES } from '../constants';
import { PowerUpType } from '../types';

interface LuckyBonusModalProps {
    onClose: () => void;
}

const LuckyBonusModal: React.FC<LuckyBonusModalProps> = ({ onClose }) => {
    return (
        <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/90 animate-in fade-in duration-300">
            {/* Background Fireworks Effect (Simulated with CSS/particles) */}
            <div className="absolute inset-0 overflow-hidden">
                {[...Array(20)].map((_, i) => (
                    <div
                        key={i}
                        className="absolute w-2 h-2 bg-yellow-400 rounded-full animate-ping"
                        style={{
                            top: `${Math.random() * 100}%`,
                            left: `${Math.random() * 100}%`,
                            animationDelay: `${Math.random() * 2}s`,
                            animationDuration: '1s'
                        }}
                    />
                ))}
            </div>

            <div className="bg-gradient-to-b from-purple-900 to-indigo-900 border-4 border-yellow-400 rounded-3xl p-8 max-w-md w-full text-center relative shadow-[0_0_100px_rgba(250,204,21,0.5)] animate-in zoom-in duration-500">
                <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-yellow-400 rounded-full p-4 border-4 border-purple-900 shadow-xl">
                    <Trophy size={48} className="text-purple-900 animate-bounce" />
                </div>

                <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-200 via-yellow-400 to-yellow-200 mb-2 mt-8 drop-shadow-lg italic">
                    LUCKY BONUS!
                </h2>
                <p className="text-purple-200 font-bold text-lg mb-6">You hit the 20% Jackpot!</p>

                <div className="grid grid-cols-3 gap-4 mb-8">
                    <div className="flex flex-col items-center bg-black/30 p-2 rounded-xl border border-white/10">
                        <img src={POWERUP_IMAGES[PowerUpType.BOMB]} className="w-12 h-12 mb-1 drop-shadow-lg" />
                        <span className="font-black text-green-400 text-xl">+5</span>
                    </div>
                    <div className="flex flex-col items-center bg-black/30 p-2 rounded-xl border border-white/10">
                        <img src={POWERUP_IMAGES[PowerUpType.ELECTRIC]} className="w-12 h-12 mb-1 drop-shadow-lg" />
                        <span className="font-black text-green-400 text-xl">+5</span>
                    </div>
                    <div className="flex flex-col items-center bg-black/30 p-2 rounded-xl border border-white/10">
                        <img src={POWERUP_IMAGES[PowerUpType.COLOR_DRAIN]} className="w-12 h-12 mb-1 drop-shadow-lg" />
                        <span className="font-black text-green-400 text-xl">+5</span>
                    </div>
                    <div className="flex flex-col items-center bg-black/30 p-2 rounded-xl border border-white/10">
                        <img src={POWERUP_IMAGES[PowerUpType.HAMMER]} className="w-12 h-12 mb-1 drop-shadow-lg" />
                        <span className="font-black text-green-400 text-xl">+5</span>
                    </div>
                    <div className="flex flex-col items-center bg-black/30 p-2 rounded-xl border border-white/10">
                        <img src={POWERUP_IMAGES[PowerUpType.SHUFFLE]} className="w-12 h-12 mb-1 drop-shadow-lg" />
                        <span className="font-black text-green-400 text-xl">+5</span>
                    </div>
                    <div className="flex flex-col items-center justify-center">
                        <Sparkles className="text-yellow-400 w-8 h-8 animate-spin-slow" />
                    </div>
                </div>

                <button
                    onClick={onClose}
                    className="w-full bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-400 hover:to-orange-400 text-white font-black text-xl py-4 rounded-2xl shadow-lg transition-transform active:scale-95 border-b-4 border-orange-700 active:border-b-0 active:translate-y-1"
                >
                    CLAIM REWARDS
                </button>
            </div>
        </div>
    );
};

export default LuckyBonusModal;
