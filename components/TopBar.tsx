
import React, { useState, useEffect } from 'react';
import { UserProgress, UltimateType } from '../types';
import { Star, Heart, Plus, Infinity as InfinityIcon, Settings, X, Music, Volume2, Rocket, Crosshair, Zap, Disc, Lock, Check } from 'lucide-react';
import { LIFE_REGEN_MS, COIN_URL, GEM_URL } from '../constants';
import { audioManager } from '../utils/audioManager';

interface TopBarProps {
    user: UserProgress;
    onOpenShop: () => void;
    onBuyLives: (amount: number, cost: number) => void;
    onSelectUltimate: (type: UltimateType) => void;
    onSettingsOpenChange?: (open: boolean) => void;
    onNavigateToSettings?: () => void;
}

const TopBar: React.FC<TopBarProps> = ({ user, onOpenShop, onBuyLives, onSelectUltimate, onSettingsOpenChange, onNavigateToSettings }) => {
    const [timeLeft, setTimeLeft] = useState<string | null>(null);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const handleSettingsOpenChange = (open: boolean) => {
        setIsSettingsOpen(open);
        onSettingsOpenChange?.(open);
    };
    const [showHeartModal, setShowHeartModal] = useState(false);
    const [musicVol, setMusicVol] = useState(0.5);
    const [sfxVol, setSfxVol] = useState(0.5);

    useEffect(() => {
        if (user.lives >= user.maxLives || user.infiniteHearts) {
            setTimeLeft(null);
            return;
        }

        const interval = setInterval(() => {
            const now = Date.now();
            const elapsed = now - user.lastLifeRegen;
            const remaining = Math.max(0, LIFE_REGEN_MS - elapsed);

            const minutes = Math.floor(remaining / 60000);
            const seconds = Math.floor((remaining % 60000) / 1000);

            setTimeLeft(`${minutes}:${seconds < 10 ? '0' : ''}${seconds}`);
        }, 1000);

        return () => clearInterval(interval);
    }, [user.lives, user.maxLives, user.lastLifeRegen, user.infiniteHearts]);

    const handleMusicChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = parseFloat(e.target.value);
        setMusicVol(val);
        audioManager.setMusicVolume(val);
    }

    const handleSfxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = parseFloat(e.target.value);
        setSfxVol(val);
        audioManager.setSFXVolume(val);
        if (val > 0) audioManager.playSFX('click'); // Feedback
    }

    return (
        <>
            <div className="w-full bg-slate-900/95 text-white pt-[max(12px,env(safe-area-inset-top))] pb-3 px-4 flex justify-between items-center shadow-lg border-b border-slate-700 sticky top-0 z-50 backdrop-blur-md">
                <div className="flex items-center gap-3">
                    {/* Settings Button */}
                    <button
                        onClick={() => { audioManager.playSFX('click'); onNavigateToSettings?.(); }}
                        className="p-2.5 bg-slate-800 rounded-full hover:bg-slate-700 border border-slate-600 transition-colors shadow-sm active:scale-95"
                    >
                        <Settings size={20} />
                    </button>

                    {/* Level Indicator */}
                    <div className="relative">
                        <div className="w-11 h-11 rounded-full bg-indigo-600 flex items-center justify-center border-2 border-indigo-400 shadow-lg shadow-indigo-500/20">
                            <span className="font-bold text-lg">{user.level}</span>
                        </div>
                        <div className="absolute -bottom-1 -right-1 bg-yellow-500 rounded-full p-0.5 shadow-sm border border-slate-900">
                            <Star size={12} fill="white" />
                        </div>
                    </div>

                    {/* Lives Indicator */}
                    <div className="relative group cursor-pointer transition-transform active:scale-95" onClick={() => { audioManager.playSFX('click'); setShowHeartModal(true); }}>
                        <div className="flex items-center gap-1.5 bg-slate-800 pl-3 pr-2 py-1.5 rounded-full border border-red-900/50 shadow-inner">
                            <Heart size={20} className="fill-red-500 text-red-500" />
                            <span className="font-bold text-base min-w-[1ch] text-center">
                                {user.infiniteHearts ? <InfinityIcon size={18} /> : `${user.lives}`}
                            </span>
                            <div className="bg-green-500 rounded-full p-0.5 ml-1 hover:bg-green-400">
                                <Plus size={12} className="text-white" />
                            </div>
                        </div>
                        {timeLeft && (
                            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-slate-300 font-mono bg-slate-900/90 px-2 py-0.5 rounded-full border border-slate-700 shadow-xl z-50">
                                {timeLeft}
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex gap-2">
                    <div className="flex items-center gap-1.5 bg-slate-800 pl-2 pr-1.5 py-1 rounded-full border border-slate-700 cursor-pointer hover:bg-slate-700 transition-colors shadow-sm active:scale-95" onClick={() => { audioManager.playSFX('click'); onOpenShop(); }}>
                        <img
                            src={COIN_URL}
                            alt="Coins"
                            className="w-8 h-8 rounded-full object-cover shadow-sm"
                        />
                        <span className="font-bold text-sm min-w-[2ch] text-right hidden sm:block">{user.coins}</span>
                        <span className="font-bold text-sm sm:hidden">{user.coins >= 1000 ? `${(user.coins/1000).toFixed(1)}k` : user.coins}</span>
                        <div className="bg-slate-700 rounded-full p-0.5">
                            <Plus size={10} className="text-green-400" />
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5 bg-slate-800 pl-2 pr-1.5 py-1 rounded-full border border-slate-700 cursor-pointer hover:bg-slate-700 transition-colors shadow-sm active:scale-95" onClick={() => { audioManager.playSFX('click'); onOpenShop(); }}>
                        <img
                            src={GEM_URL}
                            alt="Gems"
                            className="w-8 h-8 rounded-full object-cover shadow-sm"
                        />
                        <span className="font-bold text-sm min-w-[1ch] text-right">{user.gems}</span>
                        <div className="bg-slate-700 rounded-full p-0.5">
                            <Plus size={10} className="text-green-400" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Settings Modal */}
            {isSettingsOpen && (
                <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
                    <div className="bg-slate-800 p-6 rounded-2xl border border-slate-600 shadow-2xl w-80 relative overflow-hidden">
                        {/* Background decoration */}
                        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none"></div>

                        <button
                            onClick={() => { audioManager.playSFX('click'); handleSettingsOpenChange(false); }}
                            className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
                        >
                            <X size={24} />
                        </button>

                        <h2 className="text-2xl font-bold text-white mb-6 text-center tracking-tight">Settings</h2>

                        <div className="space-y-6">
                            {/* Music Volume */}
                            <div className="bg-slate-700/50 p-4 rounded-xl border border-slate-600/50">
                                <div className="flex items-center gap-3 mb-3">
                                    <Music size={20} className="text-indigo-400" />
                                    <span className="font-bold text-slate-200">Music</span>
                                    <span className="ml-auto text-xs text-slate-400 font-mono bg-slate-800 px-2 py-0.5 rounded">{Math.round(musicVol * 100)}%</span>
                                </div>
                                <input
                                    type="range"
                                    min="0" max="1" step="0.05"
                                    value={musicVol}
                                    onChange={handleMusicChange}
                                    className="w-full h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400"
                                />
                            </div>

                            {/* SFX Volume */}
                            <div className="bg-slate-700/50 p-4 rounded-xl border border-slate-600/50">
                                <div className="flex items-center gap-3 mb-3">
                                    <Volume2 size={20} className="text-green-400" />
                                    <span className="font-bold text-slate-200">SFX</span>
                                    <span className="ml-auto text-xs text-slate-400 font-mono bg-slate-800 px-2 py-0.5 rounded">{Math.round(sfxVol * 100)}%</span>
                                </div>
                                <input
                                    type="range"
                                    min="0" max="1" step="0.05"
                                    value={sfxVol}
                                    onChange={handleSfxChange}
                                    className="w-full h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-green-500 hover:accent-green-400"
                                />
                            </div>
                        </div>

                        {/* Ultimate Ability Selection */}
                        <div className="bg-slate-700/50 p-4 rounded-xl border border-slate-600/50 mt-6"> {/* Added mt-6 for spacing */}
                            <h3 className="font-bold text-slate-200 mb-3 flex items-center gap-2">
                                <Rocket size={16} className="text-red-400" /> Equipped Ultimate
                            </h3>
                            <div className="grid grid-cols-4 gap-2">
                                {[
                                    { id: UltimateType.MISSILE, icon: Rocket, color: 'text-orange-400' },
                                    { id: UltimateType.MACHINE_GUN, icon: Crosshair, color: 'text-yellow-400' },
                                    { id: UltimateType.LASER_BEAM, icon: Zap, color: 'text-cyan-400' },
                                    { id: UltimateType.ORB_EXPLOSION, icon: Disc, color: 'text-purple-400' }
                                ].map((ult) => {
                                    const isUnlocked = user.unlockedUltimates.includes(ult.id);
                                    const isSelected = user.selectedUltimate === ult.id;

                                    return (
                                        <button
                                            key={ult.id}
                                            onClick={() => {
                                                if (isUnlocked) {
                                                    onSelectUltimate(ult.id);
                                                    audioManager.playSFX('click');
                                                }
                                            }}
                                            className={`
                                                relative aspect-square rounded-lg flex items-center justify-center border-2 transition-all
                                                ${isSelected ? 'bg-slate-600 border-green-500 shadow-[0_0_10px_rgba(34,197,94,0.3)]' : 'bg-slate-800 border-slate-600'}
                                                ${!isUnlocked ? 'opacity-50 grayscale cursor-not-allowed' : 'hover:bg-slate-700 cursor-pointer'}
                                            `}
                                        >
                                            <ult.icon size={20} className={ult.color} />
                                            {!isUnlocked && <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg"><Lock size={12} className="text-white" /></div>}
                                            {isSelected && <div className="absolute -top-1 -right-1 bg-green-500 rounded-full p-0.5"><Check size={8} className="text-white" strokeWidth={4} /></div>}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <button
                            onClick={() => { audioManager.playSFX('click'); handleSettingsOpenChange(false); }}
                            className="mt-8 w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold py-3 rounded-xl shadow-lg transition-all active:scale-95"
                        >
                            Close Settings
                        </button>
                    </div>
                </div>
            )}

            {/* Heart Purchase Modal */}
            {showHeartModal && (
                <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in zoom-in">
                    <div className="bg-slate-800 p-8 rounded-2xl border-2 border-red-500 shadow-2xl text-center max-w-xs w-full">
                        <Heart size={48} className="text-red-500 mx-auto mb-4 animate-pulse" fill="currentColor" />
                        <h2 className="text-2xl font-black text-white mb-2">Need Lives?</h2>

                        {user.lives >= user.maxLives ? (
                            <>
                                <p className="text-slate-300 mb-6 font-bold text-lg">Hearts are full!</p>
                                <button onClick={() => setShowHeartModal(false)} className="w-full bg-slate-600 hover:bg-slate-500 text-white font-bold py-3 rounded-xl shadow-lg">
                                    Close
                                </button>
                            </>
                        ) : user.lives === 0 ? (
                            <>
                                <p className="text-slate-300 mb-6">Buy 5 hearts for 5000 gold</p>
                                <button
                                    onClick={() => {
                                        if (user.coins >= 5000) {
                                            onBuyLives(user.maxLives, 5000);
                                            setShowHeartModal(false);
                                            audioManager.playSFX('match_big');
                                        } else {
                                            audioManager.playSFX('click');
                                        }
                                    }}
                                    disabled={user.coins < 5000}
                                    className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-slate-900 font-bold py-3 rounded-xl shadow-lg flex items-center justify-center gap-2"
                                >
                                    <img src={COIN_URL} className="w-5 h-5" /> 5000
                                </button>
                                <button onClick={() => setShowHeartModal(false)} className="mt-4 text-slate-400 hover:text-white font-bold">Cancel</button>
                            </>
                        ) : (
                            <>
                                <p className="text-slate-300 mb-6">Buy +1 heart for 1000 gold</p>
                                <button
                                    onClick={() => {
                                        if (user.coins >= 1000) {
                                            onBuyLives(1, 1000);
                                            setShowHeartModal(false);
                                            audioManager.playSFX('match_big');
                                        } else {
                                            audioManager.playSFX('click');
                                        }
                                    }}
                                    disabled={user.coins < 1000}
                                    className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-slate-900 font-bold py-3 rounded-xl shadow-lg flex items-center justify-center gap-2"
                                >
                                    <img src={COIN_URL} className="w-5 h-5" /> 1000
                                </button>
                                <button onClick={() => setShowHeartModal(false)} className="mt-4 text-slate-400 hover:text-white font-bold">Cancel</button>
                            </>
                        )}
                    </div>
                </div>
            )}
        </>
    );
};

export default TopBar;
