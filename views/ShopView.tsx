
import React, { useState, useEffect } from 'react';
import { UserProgress, PowerUpType } from '../types';
import { ChevronLeft, Star, Sparkles, Heart, Coins, Gem, Box, Zap, Gift, Package, Timer, Flame, PartyPopper } from 'lucide-react';
import { audioManager } from '../utils/audioManager';
import { COIN_URL, GEM_URL, POWERUP_IMAGES, WHEEL_REWARDS } from '../constants';

import { adsManager } from '../utils/adsManager';

interface ShopViewProps {
    user: UserProgress;
    onBack: () => void;
    onBuyLives: (amount: number, cost: number) => void;
    onBuyBundle: (cost: number, bundleName: string) => void;
    onSubscribe: () => void;
    onCollectDailyReward: () => void;
    onBuyBooster: (type: PowerUpType, cost: number, amount: number) => void;
    onBuyBoosterPack: (cost: number) => boolean;
    onConvertGemsToCoins: (gemCost: number, coinAmount: number) => void;
    onBuyMysteryBox: (gemCost: number) => { type: string, amount: number, label: string } | null;
    onSpinWheel: () => { rewardIndex: number, reward: any } | null;
    onBuyUltimateCrate: (cost: number) => any | null;
    onShowLoginRequired: () => void;
}

const ShopView: React.FC<ShopViewProps> = ({
    user,
    onBack,
    onBuyLives,
    onBuyBundle,
    onSubscribe,
    onCollectDailyReward,
    onBuyBooster,
    onBuyBoosterPack,
    onConvertGemsToCoins,
    onBuyMysteryBox,
    onSpinWheel,
    onBuyUltimateCrate,
    onShowLoginRequired
}) => {
    const [mysteryBoxResult, setMysteryBoxResult] = useState<{ type: string, amount: number, label: string } | null>(null);
    const [ultimateCrateResult, setUltimateCrateResult] = useState<any | null>(null);
    const [showLevelRushReward, setShowLevelRushReward] = useState(false);
    
    // Timer States
    const [boosterSaleTimer, setBoosterSaleTimer] = useState<string>('');
    const [happyHourTimer, setHappyHourTimer] = useState<string>('');
    const [levelRushTimer, setLevelRushTimer] = useState<string>('');
    const [isBoosterSaleActive, setIsBoosterSaleActive] = useState(false);
    const [isHappyHourActive, setIsHappyHourActive] = useState(false);
    const [isLevelRushActive, setIsLevelRushActive] = useState(false);

    useEffect(() => {
        const updateTimers = () => {
            const now = Date.now();

            // 1. Booster Sale (10 mins)
            const saleStart = user.lastBoosterSale || 0;
            const saleEnd = saleStart + 10 * 60 * 1000;
            if (now < saleEnd) {
                setIsBoosterSaleActive(true);
                const diff = saleEnd - now;
                const m = Math.floor(diff / 60000);
                const s = Math.floor((diff % 60000) / 1000);
                setBoosterSaleTimer(`${m}:${s.toString().padStart(2, '0')}`);
            } else {
                setIsBoosterSaleActive(false);
                setBoosterSaleTimer('');
            }

            // 2. Happy Hour (2 hours)
            const happyStart = user.happyHourStart || 0;
            const happyEnd = happyStart + 2 * 60 * 60 * 1000;
            if (now < happyEnd) {
                setIsHappyHourActive(true);
                const diff = happyEnd - now;
                const h = Math.floor(diff / 3600000);
                const m = Math.floor((diff % 3600000) / 60000);
                const s = Math.floor((diff % 60000) / 1000);
                setHappyHourTimer(`${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
            } else {
                setIsHappyHourActive(false);
                setHappyHourTimer('');
            }

            // 3. Level Rush (5 mins)
            if (user.levelRushActive && user.levelRushExpiry && now < user.levelRushExpiry) {
                setIsLevelRushActive(true);
                const diff = user.levelRushExpiry - now;
                const m = Math.floor(diff / 60000);
                const s = Math.floor((diff % 60000) / 1000);
                setLevelRushTimer(`${m}:${s.toString().padStart(2, '0')}`);
            } else {
                setIsLevelRushActive(false);
                setLevelRushTimer('');
            }
        };

        updateTimers();
        const interval = setInterval(updateTimers, 1000);
        return () => clearInterval(interval);
    }, [user.lastBoosterSale, user.happyHourStart, user.levelRushActive, user.levelRushExpiry]);

    const checkGuest = (): boolean => {
        if (!user.user_id || user.isGuest) {
            audioManager.playSFX('error');
            onShowLoginRequired();
            return true;
        }
        return false;
    };

    const getDiscountedPrice = (originalPrice: number) => {
        return isBoosterSaleActive ? Math.floor(originalPrice / 2) : originalPrice;
    };

    const handleBuyBooster = (type: PowerUpType, originalCost: number) => {
        const finalCost = getDiscountedPrice(originalCost);
        
        if (user.coins >= finalCost) {
            audioManager.playSFX('match_big');
            onBuyBooster(type, finalCost, 3);
        } else {
            audioManager.playSFX('match_big');
            audioManager.playSFX('error');
        }
    };

    const handleBuyBoosterPack = () => {
        const cost = 5000;
        if (user.coins >= cost) {
            audioManager.playSFX('error');
            onBuyBoosterPack(cost);
        }
    };

    const handleBuyLevelRushPack = () => {
        // Special Level Rush Deal: 50% OFF Mega Pack basically (2500 coins)
        const cost = 2500;
        if (user.coins >= cost) {
            const success = onBuyBoosterPack(cost);
            if (success) {
                setShowLevelRushReward(true);
            }
        } else {
            audioManager.playSFX('error');
        }
    };

    const handleBuyMysteryBox = () => {
        const result = onBuyMysteryBox(100);
        if (result) {
            audioManager.playSFX('match_big');
            setMysteryBoxResult(result);
            setTimeout(() => setMysteryBoxResult(null), 3000);
        } else {
            audioManager.playSFX('error');
        }
    };

    const handleBuyUltimateCrate = () => {
        const result = onBuyUltimateCrate(500);
        if (result) {
            setUltimateCrateResult(result);
            audioManager.playSFX('match_big');
            setTimeout(() => setUltimateCrateResult(null), 3000);
        } else {
            audioManager.playSFX('error');
        }
    };

    const canCollectDaily = user.subscriptionActive && Date.now() - (user.lastDailySubscriptionReward || 0) >= 86400000;

    return (
        <div className="flex-1 flex flex-col h-full bg-slate-900 text-white overflow-y-auto font-fredoka">
            {/* Top Bar */}
            <div className="flex items-center justify-between p-4 bg-slate-800 shadow-md sticky top-0 z-50 border-b border-slate-700">
                <button onClick={() => { audioManager.playSFX('click'); onBack(); }} className="bg-slate-700 px-4 py-2 rounded-lg font-bold hover:bg-slate-600 transition-colors">Back</button>
                <h1 className="text-2xl font-black italic tracking-wider">SHOP</h1>
                <div className="flex items-center gap-2">
                     <div className="bg-slate-900 px-3 py-1 rounded-full flex items-center gap-2 border border-slate-700">
                        <img src={COIN_URL} className="w-5 h-5" />
                        <span className="font-bold">{user.coins.toLocaleString()}</span>
                     </div>
                     <div className="bg-slate-900 px-3 py-1 rounded-full flex items-center gap-2 border border-slate-700">
                        <img src={GEM_URL} className="w-5 h-5" />
                        <span className="font-bold">{user.gems.toLocaleString()}</span>
                     </div>
                </div>
            </div>

            <div className="flex-1 p-4 space-y-6">
                
                {/* DEALS BANNERS */}
                <div className="space-y-3">
                    {/* Happy Hour Banner */}
                    {isHappyHourActive && (
                        <div className="bg-gradient-to-r from-purple-600 via-pink-600 to-purple-600 p-4 rounded-xl shadow-[0_0_20px_rgba(236,72,153,0.5)] border-2 border-pink-400 animate-pulse relative overflow-hidden">
                             <div className="absolute inset-0 bg-white/10 skew-x-12 translate-x-[-100%] animate-shimmer"></div>
                             <div className="flex items-center justify-between relative z-10">
                                <div className="flex items-center gap-3">
                                    <PartyPopper className="text-yellow-300 w-8 h-8" />
                                    <div>
                                        <h3 className="text-xl font-black text-white italic">HAPPY HOUR ACTIVE!</h3>
                                        <p className="text-pink-100 text-sm font-bold">Rewarded Ads give 2x Boosters!</p>
                                    </div>
                                </div>
                                <div className="bg-black/40 px-3 py-1 rounded-lg font-mono font-bold text-yellow-300 border border-yellow-300/30">
                                    {happyHourTimer}
                                </div>
                             </div>
                        </div>
                    )}

                    {/* Booster Sale Banner */}
                    {isBoosterSaleActive && (
                        <div className="bg-gradient-to-r from-red-600 to-orange-600 p-4 rounded-xl shadow-[0_0_20px_rgba(239,68,68,0.5)] border-2 border-red-400 relative overflow-hidden">
                             <div className="flex items-center justify-between relative z-10">
                                <div className="flex items-center gap-3">
                                    <Flame className="text-yellow-300 w-8 h-8 animate-bounce" />
                                    <div>
                                        <h3 className="text-xl font-black text-white italic">FLASH SALE!</h3>
                                        <p className="text-orange-100 text-sm font-bold">50% OFF ALL BOOSTERS</p>
                                    </div>
                                </div>
                                <div className="bg-black/40 px-3 py-1 rounded-lg font-mono font-bold text-red-300 border border-red-300/30 flex items-center gap-2">
                                    <Timer size={16} />
                                    {boosterSaleTimer}
                                </div>
                             </div>
                        </div>
                    )}
                </div>

                {/* Level Rush Offer */}
                {isLevelRushActive && (
                    <section className="bg-gradient-to-br from-indigo-900 to-slate-900 rounded-xl p-6 border-2 border-indigo-500 shadow-[0_0_30px_rgba(99,102,241,0.3)] relative overflow-hidden">
                        <div className="absolute top-0 right-0 bg-indigo-500 text-white text-xs font-bold px-3 py-1 rounded-bl-xl z-10">
                            SPECIAL OFFER
                        </div>
                        <div className="flex items-center gap-2 mb-4 relative z-10">
                            <Zap className="text-cyan-400" size={28} />
                            <div>
                                <h2 className="text-2xl font-black italic bg-clip-text text-transparent bg-gradient-to-r from-cyan-300 to-blue-300">LEVEL RUSH</h2>
                                <p className="text-indigo-200 text-xs">You're on fire! Grab this deal!</p>
                            </div>
                            <div className="ml-auto bg-indigo-950/80 px-3 py-1 rounded-lg font-mono font-bold text-cyan-300 border border-cyan-500/30">
                                {levelRushTimer}
                            </div>
                        </div>
                        
                        <div className="bg-slate-800/50 rounded-xl p-4 flex items-center justify-between border border-indigo-500/30 backdrop-blur-sm relative z-10">
                             <div className="flex items-center gap-4">
                                <div className="relative">
                                    <Package size={48} className="text-indigo-300" />
                                    <div className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] font-bold px-1.5 rounded-full animate-bounce">
                                        -50%
                                    </div>
                                </div>
                                <div>
                                    <h3 className="font-bold text-lg">Rush Pack</h3>
                                    <div className="flex gap-1 mt-1">
                                        <img src={POWERUP_IMAGES[PowerUpType.BOMB]} className="w-6 h-6 rounded-md border border-white/20" title="Bomb" />
                                        <img src={POWERUP_IMAGES[PowerUpType.ELECTRIC]} className="w-6 h-6 rounded-md border border-white/20" title="Electric" />
                                        <img src={POWERUP_IMAGES[PowerUpType.COLOR_DRAIN]} className="w-6 h-6 rounded-md border border-white/20" title="Color Bomb" />
                                        <img src={POWERUP_IMAGES[PowerUpType.HAMMER]} className="w-6 h-6 rounded-md border border-white/20" title="Hammer" />
                                        <img src={POWERUP_IMAGES[PowerUpType.SHUFFLE]} className="w-6 h-6 rounded-md border border-white/20" title="Shuffle" />
                                    </div>
                                    <p className="text-indigo-300 text-[10px] font-bold mt-0.5">All Boosters x5</p>
                                </div>
                             </div>
                             
                             <button
                                onClick={handleBuyLevelRushPack}
                                disabled={user.coins < 2500}
                                className="bg-green-500 hover:bg-green-400 disabled:bg-slate-600 text-white font-bold py-2 px-6 rounded-xl shadow-lg transition-transform active:scale-95 flex flex-col items-center min-w-[100px]"
                             >
                                <span className="text-sm line-through opacity-70">5000</span>
                                <div className="flex items-center gap-1">
                                    <img src={COIN_URL} className="w-4 h-4" />
                                    <span className="text-xl">2500</span>
                                </div>
                             </button>
                        </div>
                    </section>
                )}

                {/* Boosters */}
                <section className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                    <div className="flex items-center gap-2 mb-4">
                        <Zap className="text-yellow-400" size={28} />
                        <h2 className="text-xl font-black">BOOSTERS</h2>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            onClick={() => handleBuyBooster(PowerUpType.BOMB, 1000)}
                            className="bg-gradient-to-br from-orange-600 to-red-600 hover:brightness-110 p-4 rounded-xl flex flex-col items-center gap-2 relative overflow-hidden"
                        >
                            {isBoosterSaleActive && <div className="absolute top-2 right-2 bg-yellow-400 text-red-900 text-[10px] font-bold px-1.5 rounded">-50%</div>}
                            <img src={POWERUP_IMAGES[PowerUpType.BOMB]} className="w-12 h-12" />
                            <span className="font-bold">Bomb x3</span>
                            <div className="flex items-center gap-1 bg-slate-900/50 px-3 py-1 rounded-full">
                                <img src={COIN_URL} className="w-4 h-4" />
                                <span className={isBoosterSaleActive ? "text-yellow-300" : ""}>{getDiscountedPrice(1000)}</span>
                                {isBoosterSaleActive && <span className="text-[10px] line-through text-slate-400 ml-1">1000</span>}
                            </div>
                        </button>
                        <button
                            onClick={() => handleBuyBooster(PowerUpType.ELECTRIC, 1200)}
                            className="bg-gradient-to-br from-blue-600 to-cyan-600 hover:brightness-110 p-4 rounded-xl flex flex-col items-center gap-2 relative overflow-hidden"
                        >
                            {isBoosterSaleActive && <div className="absolute top-2 right-2 bg-yellow-400 text-blue-900 text-[10px] font-bold px-1.5 rounded">-50%</div>}
                            <img src={POWERUP_IMAGES[PowerUpType.ELECTRIC]} className="w-12 h-12" />
                            <span className="font-bold">Lightning x3</span>
                            <div className="flex items-center gap-1 bg-slate-900/50 px-3 py-1 rounded-full">
                                <img src={COIN_URL} className="w-4 h-4" />
                                <span className={isBoosterSaleActive ? "text-yellow-300" : ""}>{getDiscountedPrice(1200)}</span>
                                {isBoosterSaleActive && <span className="text-[10px] line-through text-slate-400 ml-1">1200</span>}
                            </div>
                        </button>
                        <button
                            onClick={() => handleBuyBooster(PowerUpType.COLOR_DRAIN, 1500)}
                            className="bg-gradient-to-br from-purple-600 to-pink-600 hover:brightness-110 p-4 rounded-xl flex flex-col items-center gap-2 relative overflow-hidden"
                        >
                            {isBoosterSaleActive && <div className="absolute top-2 right-2 bg-yellow-400 text-purple-900 text-[10px] font-bold px-1.5 rounded">-50%</div>}
                            <img src={POWERUP_IMAGES[PowerUpType.COLOR_DRAIN]} className="w-12 h-12" />
                            <span className="font-bold">Color Bomb x3</span>
                            <div className="flex items-center gap-1 bg-slate-900/50 px-3 py-1 rounded-full">
                                <img src={COIN_URL} className="w-4 h-4" />
                                <span className={isBoosterSaleActive ? "text-yellow-300" : ""}>{getDiscountedPrice(1500)}</span>
                                {isBoosterSaleActive && <span className="text-[10px] line-through text-slate-400 ml-1">1500</span>}
                            </div>
                        </button>
                        <button
                            onClick={handleBuyBoosterPack}
                            disabled={user.coins < 5000}
                            className="bg-gradient-to-br from-amber-600 to-yellow-600 hover:brightness-110 disabled:from-slate-700 disabled:to-slate-600 p-4 rounded-xl flex flex-col items-center gap-2"
                        >
                            <Package size={32} className="text-white" />
                            <span className="font-bold">Mega Pack</span>
                            <span className="text-xs">All x5</span>
                            <div className="flex items-center gap-1 bg-slate-900/50 px-3 py-1 rounded-full">
                                <img src={COIN_URL} className="w-4 h-4" />
                                <span>5000</span>
                            </div>
                        </button>
                    </div>
                </section>

                {/* Mystery Box */}
                <section className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                    <div className="flex items-center gap-2 mb-4">
                        <Box className="text-purple-400" size={28} />
                        <h2 className="text-xl font-black">MYSTERY BOX</h2>
                    </div>
                    <button
                        onClick={handleBuyMysteryBox}
                        disabled={user.gems < 100}
                        className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:brightness-110 disabled:from-slate-700 disabled:to-slate-600 text-white font-bold py-4 rounded-xl shadow-lg flex items-center justify-center gap-3"
                    >
                        <Gift size={24} />
                        <span>OPEN MYSTERY BOX</span>
                        <div className="flex items-center gap-1 bg-slate-900/50 px-3 py-1 rounded-full">
                            <img src={GEM_URL} className="w-4 h-4" />
                            <span>100</span>
                        </div>
                    </button>
                </section>

                {/* Ultimate Crate */}
                <section className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                    <div className="flex items-center gap-2 mb-4">
                        <Sparkles className="text-red-400" size={28} />
                        <h2 className="text-xl font-black">ULTIMATE ABILITY</h2>
                    </div>
                    <button
                        onClick={handleBuyUltimateCrate}
                        disabled={user.gems < 500}
                        className="w-full bg-gradient-to-r from-red-600 to-orange-600 hover:brightness-110 disabled:from-slate-700 disabled:to-slate-600 text-white font-bold py-4 rounded-xl shadow-lg flex items-center justify-center gap-3"
                    >
                        <Box size={24} />
                        <span>WEAPON CRATE</span>
                        <div className="flex items-center gap-1 bg-slate-900/50 px-3 py-1 rounded-full">
                            <img src={GEM_URL} className="w-4 h-4" />
                            <span>500</span>
                        </div>
                    </button>
                </section>
            </div>

            {/* Mystery Box Result */}
            {mysteryBoxResult && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 animate-in fade-in">
                    <div className="bg-gradient-to-br from-purple-600 to-pink-600 rounded-2xl p-8 text-center animate-in zoom-in">
                        <h3 className="text-2xl font-black mb-4">YOU WON!</h3>
                        <p className="text-xl font-bold">{mysteryBoxResult.label}</p>
                        <p className="text-3xl font-black text-yellow-400">+{mysteryBoxResult.amount}</p>
                    </div>
                </div>
            )}

            {/* Ultimate Crate Result */}
            {ultimateCrateResult && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 animate-in fade-in">
                    <div className="bg-gradient-to-br from-red-600 to-orange-600 rounded-2xl p-8 text-center animate-in zoom-in">
                        <h3 className="text-2xl font-black mb-4">NEW ULTIMATE!</h3>
                        <p className="text-xl font-bold">{ultimateCrateResult}</p>
                    </div>
                </div>
            )}

            {/* Level Rush Reward Modal */}
            {showLevelRushReward && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 animate-in fade-in">
                    <div className="bg-gradient-to-br from-indigo-600 to-blue-600 rounded-2xl p-8 text-center animate-in zoom-in border-4 border-cyan-400 shadow-[0_0_50px_rgba(34,211,238,0.5)] max-w-sm w-full mx-4">
                        <h3 className="text-3xl font-black mb-2 text-white italic drop-shadow-lg">LEVEL RUSH!</h3>
                        <p className="text-cyan-200 font-bold mb-6 text-sm">PACK ACQUIRED</p>
                        
                        <div className="grid grid-cols-3 gap-4 mb-6">
                            <div className="flex flex-col items-center bg-black/20 p-2 rounded-xl">
                                <img src={POWERUP_IMAGES[PowerUpType.BOMB]} className="w-10 h-10 mb-1" />
                                <span className="font-bold text-white">x5</span>
                            </div>
                            <div className="flex flex-col items-center bg-black/20 p-2 rounded-xl">
                                <img src={POWERUP_IMAGES[PowerUpType.ELECTRIC]} className="w-10 h-10 mb-1" />
                                <span className="font-bold text-white">x5</span>
                            </div>
                            <div className="flex flex-col items-center bg-black/20 p-2 rounded-xl">
                                <img src={POWERUP_IMAGES[PowerUpType.COLOR_DRAIN]} className="w-10 h-10 mb-1" />
                                <span className="font-bold text-white">x5</span>
                            </div>
                            <div className="flex flex-col items-center bg-black/20 p-2 rounded-xl">
                                <img src={POWERUP_IMAGES[PowerUpType.HAMMER]} className="w-10 h-10 mb-1" />
                                <span className="font-bold text-white">x5</span>
                            </div>
                            <div className="flex flex-col items-center bg-black/20 p-2 rounded-xl">
                                <img src={POWERUP_IMAGES[PowerUpType.SHUFFLE]} className="w-10 h-10 mb-1" />
                                <span className="font-bold text-white">x5</span>
                            </div>
                        </div>

                        <button 
                            onClick={() => setShowLevelRushReward(false)}
                            className="bg-cyan-500 hover:bg-cyan-400 text-white font-bold py-3 px-8 rounded-xl shadow-lg w-full"
                        >
                            AWESOME!
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ShopView;
