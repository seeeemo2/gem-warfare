
import React, { useState, useEffect } from 'react';
import { CheckCircle, Circle, Star, Trophy, Hexagon, Zap, Clock, Ticket } from 'lucide-react';
import { audioManager } from '../utils/audioManager';
import { Quest, QuestTimeFrame, GoalType, GemType, PowerUpType, BPMission } from '../types';

export const QUEST_STORAGE_KEY = 'starry_quests_v4_fixed';
export const QUEST_TIMESTAMPS_KEY = 'starry_quests_timestamps_fixed';

interface QuestViewProps {
    onBack: () => void;
    bpMissions: BPMission[];
    onClaimBPMission: (missionId: string) => void;
    initialTab?: 'REGULAR' | 'BATTLE_PASS';
}

const QuestView: React.FC<QuestViewProps> = ({ onBack, bpMissions, onClaimBPMission, initialTab = 'REGULAR' }) => {
    const [activeTab, setActiveTab] = useState<'REGULAR' | 'BATTLE_PASS'>(initialTab);
    const [activeTimeFrame, setActiveTimeFrame] = useState<QuestTimeFrame>(QuestTimeFrame.DAILY);
    const [quests, setQuests] = useState<Quest[]>([]);
    const [timeLeft, setTimeLeft] = useState<{ daily: string, weekly: string, monthly: string }>({ daily: '', weekly: '', monthly: '' });

    useEffect(() => {
        checkAndRegenerateQuests();
        const interval = setInterval(() => {
            updateTimers();
        }, 1000);
        
        // Listen for quest updates from mission events
        const handleQuestsUpdated = (event: CustomEvent) => {
            setQuests(event.detail);
        };
        
        window.addEventListener('questsUpdated', handleQuestsUpdated as EventListener);
        
        return () => {
            clearInterval(interval);
            window.removeEventListener('questsUpdated', handleQuestsUpdated as EventListener);
        };
    }, []);

    const handleClaimQuest = (questId: string) => {
        const storedQuests = localStorage.getItem(QUEST_STORAGE_KEY);
        let quests: Quest[] = storedQuests ? JSON.parse(storedQuests) : [];
        
        const quest = quests.find(q => q.id === questId);
        if (quest && quest.current >= quest.target && !quest.claimed) {
            // Update quest as claimed
            const updatedQuests = quests.map(q => 
                q.id === questId ? { ...q, claimed: true } : q
            );
            
            localStorage.setItem(QUEST_STORAGE_KEY, JSON.stringify(updatedQuests));
            setQuests(updatedQuests);
            
            // Award rewards (this would need to be connected to the main app state)
            // For now, just dispatch an event that the main app can listen to
            window.dispatchEvent(new CustomEvent('questClaimed', { 
                detail: { 
                    coins: quest.rewardCoins, 
                    gems: quest.rewardGems,
                    questId: quest.id 
                } 
            }));
        }
    };

    const getNextExpiry = (frame: QuestTimeFrame): number => {
        const now = new Date();
        if (frame === QuestTimeFrame.DAILY) {
            const tomorrow = new Date(now);
            tomorrow.setHours(24, 0, 0, 0);
            return tomorrow.getTime();
        } else if (frame === QuestTimeFrame.WEEKLY) {
            const nextWeek = new Date(now);
            const day = now.getDay();
            const diff = now.getDate() - day + (day === 0 ? -6 : 1) + 7;
            nextWeek.setDate(diff);
            nextWeek.setHours(0, 0, 0, 0);
            return nextWeek.getTime();
        } else {
            const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
            return nextMonth.getTime();
        }
    }

    const updateTimers = () => {
        const now = Date.now();
        const storedTimestamps = JSON.parse(localStorage.getItem(QUEST_TIMESTAMPS_KEY) || '{}');

        const format = (ms: number) => {
            if (ms <= 0) return "00:00:00";
            const d = Math.floor(ms / (1000 * 60 * 60 * 24));
            const h = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const m = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
            const s = Math.floor((ms % (1000 * 60)) / 1000);
            if (d > 0) return `${d}d ${h}h`;
            return `${h}h ${m}m ${s}s`;
        };

        setTimeLeft({
            daily: format((storedTimestamps[QuestTimeFrame.DAILY] || 0) - now),
            weekly: format((storedTimestamps[QuestTimeFrame.WEEKLY] || 0) - now),
            monthly: format((storedTimestamps[QuestTimeFrame.MONTHLY] || 0) - now)
        });
    }

    const getRandomMission = (difficulty: number, idPrefix: string): Quest => {
        const templates = [
            { type: GoalType.SCORE, desc: "Score Points", base: 3000, scale: 2000 },
            { type: GoalType.MATCH_TOTAL, desc: "Match Gems Total", base: 100, scale: 50 },
            { type: GoalType.COLLECT, desc: "Match Red Gems", item: GemType.RED, base: 20, scale: 10 },
            { type: GoalType.COLLECT, desc: "Match Blue Gems", item: GemType.BLUE, base: 20, scale: 10 },
            { type: GoalType.COLLECT, desc: "Match Green Gems", item: GemType.GREEN, base: 20, scale: 10 },
            { type: GoalType.COLLECT, desc: "Match Purple Gems", item: GemType.PURPLE, base: 20, scale: 10 },
            { type: GoalType.COLLECT, desc: "Match Yellow Gems", item: GemType.YELLOW, base: 20, scale: 10 },
            { type: GoalType.CREATE_BOOSTER, desc: "Create Bombs", item: PowerUpType.BOMB, base: 3, scale: 2 },
            { type: GoalType.CREATE_BOOSTER, desc: "Create Lightning", item: PowerUpType.ELECTRIC, base: 3, scale: 2 },
            { type: GoalType.CREATE_BOOSTER, desc: "Create Color Bombs", item: PowerUpType.COLOR_DRAIN, base: 1, scale: 1 },
            { type: GoalType.WIN_LEVEL, desc: "Win Levels", base: 1, scale: 1 },
        ];

        const tmpl = templates[Math.floor(Math.random() * templates.length)];
        const target = Math.floor(tmpl.base + (tmpl.scale * difficulty));

        return {
            id: `${idPrefix}-${Math.random().toString(36).substr(2, 5)}`,
            timeFrame: QuestTimeFrame.DAILY,
            type: tmpl.type,
            target: target,
            current: 0,
            description: `${tmpl.desc.replace('Points', target + ' Pts').replace('Match', 'Match ' + target).replace('Create', 'Create ' + target).replace('Win', 'Win ' + target)}`,
            targetItem: tmpl.item,
            rewardCoins: 100,
            rewardGems: 5,
            claimed: false,
            expiresAt: 0
        };
    }

    const generateQuests = (timeFrame: QuestTimeFrame, expiry: number): Quest[] => {
        const countMap = { 'DAILY': 10, 'WEEKLY': 15, 'MONTHLY': 30 };
        const diffMap = { 'DAILY': 1, 'WEEKLY': 4, 'MONTHLY': 10 };

        const count = countMap[timeFrame];
        const diff = diffMap[timeFrame];
        const newQuests: Quest[] = [];

        // Define rewards based on time frame
        let coinReward = 100;
        let gemReward = 5;
        
        if (timeFrame === QuestTimeFrame.WEEKLY) {
            coinReward = Math.floor(Math.random() * (1000 - 500 + 1)) + 500;
            gemReward = 15;
        } else if (timeFrame === QuestTimeFrame.MONTHLY) {
            coinReward = Math.floor(Math.random() * (3000 - 2000 + 1)) + 2000;
            gemReward = 50;
        }

        for (let i = 0; i < count; i++) {
            const q = getRandomMission(diff + (i * 0.2), `${timeFrame}-${Date.now()}-${i}`);
            q.timeFrame = timeFrame;
            q.expiresAt = expiry;
            q.rewardCoins = coinReward;
            q.rewardGems = gemReward;
            newQuests.push(q);
        }
        return newQuests;
    }

    const checkAndRegenerateQuests = () => {
        const storedQuests = localStorage.getItem(QUEST_STORAGE_KEY);
        const storedTimestampsStr = localStorage.getItem(QUEST_TIMESTAMPS_KEY);

        let allQuests: Quest[] = storedQuests ? JSON.parse(storedQuests) : [];
        const timestamps = storedTimestampsStr ? JSON.parse(storedTimestampsStr) : {};

        const now = Date.now();
        const frames = [QuestTimeFrame.DAILY, QuestTimeFrame.WEEKLY, QuestTimeFrame.MONTHLY];
        let updated = false;

        frames.forEach(frame => {
            const expiry = timestamps[frame] || 0;
            const questsForFrame = allQuests.filter(q => q.timeFrame === frame);

            if (now >= expiry || questsForFrame.length === 0) {
                const newExpiry = getNextExpiry(frame);
                const newFrameQuests = generateQuests(frame, newExpiry);
                allQuests = allQuests.filter(q => q.timeFrame !== frame).concat(newFrameQuests);
                timestamps[frame] = newExpiry;
                updated = true;
            } else {
                // Migrate existing quests to new reward values
                let coinReward = 100;
                let gemReward = 5;
                
                if (frame === QuestTimeFrame.WEEKLY) {
                    coinReward = Math.floor(Math.random() * (1000 - 500 + 1)) + 500;
                    gemReward = 15;
                } else if (frame === QuestTimeFrame.MONTHLY) {
                    coinReward = Math.floor(Math.random() * (3000 - 2000 + 1)) + 2000;
                    gemReward = 50;
                }

                questsForFrame.forEach(quest => {
                    if (quest.rewardCoins !== coinReward || quest.rewardGems !== gemReward) {
                        quest.rewardCoins = coinReward;
                        quest.rewardGems = gemReward;
                        updated = true;
                    }
                });
            }
        });

        if (updated) {
            localStorage.setItem(QUEST_STORAGE_KEY, JSON.stringify(allQuests));
            localStorage.setItem(QUEST_TIMESTAMPS_KEY, JSON.stringify(timestamps));
        }
        setQuests(allQuests);
    }

    const filteredQuests = quests.filter(q => q.timeFrame === activeTimeFrame);

    return (
        <div className="flex-1 flex flex-col text-white overflow-hidden bg-slate-900/80 backdrop-blur-md">
            <div className="p-4 flex items-center gap-4 bg-slate-800/90 shadow-md z-10 border-b border-slate-700">
                <button onClick={() => { audioManager.playSFX('click'); onBack(); }} className="bg-slate-700 px-4 py-2 rounded-lg font-bold hover:bg-slate-600 transition-colors">Back</button>
                <h1 className="text-xl font-bold">Mission Center</h1>
            </div>

            {/* Main Tab Switcher */}
            <div className="flex bg-slate-800 border-b border-slate-700">
                <button
                    onClick={() => setActiveTab('REGULAR')}
                    className={`flex-1 py-3 font-bold text-center transition-all ${activeTab === 'REGULAR' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                    Regular Missions
                </button>
                <button
                    onClick={() => setActiveTab('BATTLE_PASS')}
                    className={`flex-1 py-3 font-bold text-center transition-all flex items-center justify-center gap-2 ${activeTab === 'BATTLE_PASS' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                    <Ticket size={16} /> Battle Pass
                </button>
            </div>

            {activeTab === 'REGULAR' && (
                <>
                    <div className="flex p-2 gap-2 bg-slate-800">
                        {Object.values(QuestTimeFrame).map(tab => (
                            <button
                                key={tab}
                                onClick={() => { audioManager.playSFX('click'); setActiveTimeFrame(tab); }}
                                className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all flex flex-col items-center ${activeTimeFrame === tab ? 'bg-indigo-600 text-white shadow-lg scale-105' : 'bg-slate-700 text-slate-400 hover:bg-slate-600'}`}
                            >
                                <span>{tab}</span>
                                <span className="text-[10px] font-mono opacity-80 mt-1 flex items-center gap-1">
                                    <Clock size={10} /> {timeLeft[tab.toLowerCase() as keyof typeof timeLeft]}
                                </span>
                            </button>
                        ))}
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                        {filteredQuests.length === 0 && <div className="text-center text-slate-500 py-10">Loading Missions...</div>}

                        {filteredQuests.map((quest) => {
                            const progress = Math.min(100, (quest.current / quest.target) * 100);
                            const isComplete = quest.current >= quest.target;

                            let Icon = Star;
                            if (quest.type === GoalType.SCORE) Icon = Trophy;
                            if (quest.type === GoalType.COLLECT || quest.type === GoalType.MATCH_TOTAL) Icon = Hexagon;
                            if (quest.type === GoalType.CREATE_BOOSTER) Icon = Zap;
                            if (quest.type === GoalType.WIN_LEVEL) Icon = Trophy;

                            return (
                                <div key={quest.id} className="bg-slate-800 p-3 rounded-xl border border-slate-700 shadow-lg relative overflow-hidden group hover:bg-slate-750 transition-colors">
                                    <div className="flex justify-between items-center mb-2 z-10 relative">
                                        <div className="flex items-center gap-3">
                                            <div className="bg-slate-700 p-2 rounded-lg text-indigo-400">
                                                <Icon size={20} className={isComplete ? 'text-green-400' : ''} />
                                            </div>
                                            <div>
                                                <p className="font-bold text-white text-sm group-hover:text-indigo-200 transition-colors">{quest.description}</p>
                                                <div className="flex gap-2 mt-1 text-[10px] font-bold">
                                                    <span className="text-yellow-400">+{quest.rewardCoins} Coins</span>
                                                    <span className="text-pink-400">+{quest.rewardGems} Gems</span>
                                                </div>
                                            </div>
                                        </div>
                                        {isComplete ? (
                                            quest.claimed ? (
                                                <CheckCircle className="text-green-500" size={24} />
                                            ) : (
                                                <button
                                                    onClick={() => handleClaimQuest(quest.id)}
                                                    className="bg-green-500 hover:bg-green-400 text-white font-bold px-3 py-1 rounded-full text-xs shadow-lg animate-bounce"
                                                >
                                                    Claim
                                                </button>
                                            )
                                        ) : (
                                            <Circle className="text-slate-600" size={24} />
                                        )}
                                    </div>
                                    <div className="relative z-10">
                                        <div className="flex justify-between text-[10px] mb-1 text-slate-400 font-mono">
                                            <span>Progress</span>
                                            <span>{Math.floor(quest.current)} / {quest.target}</span>
                                        </div>
                                        <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700/50">
                                            <div className={`h-full transition-all duration-500 ${isComplete ? 'bg-green-500' : 'bg-gradient-to-r from-indigo-500 to-purple-500'}`} style={{ width: `${progress}%` }}></div>
                                        </div>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </>
            )}

            {activeTab === 'BATTLE_PASS' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                    <div className="bg-amber-900/40 p-3 rounded-xl border border-amber-600/30 mb-2">
                        <h3 className="text-amber-400 font-bold text-sm">Daily Battle Pass Missions</h3>
                        <p className="text-slate-400 text-xs">Complete these to earn Battle Pass XP. Resets daily!</p>
                    </div>

                    {bpMissions.length === 0 && <div className="text-center text-slate-500 py-10">No missions available. Check back tomorrow!</div>}

                    {bpMissions.map(mission => {
                        const progress = Math.min(100, (mission.current / mission.target) * 100);
                        const isComplete = mission.current >= mission.target;

                        return (
                            <div key={mission.id} className="bg-slate-800 p-3 rounded-xl border border-slate-700 shadow-lg relative overflow-hidden">
                                <div className="flex justify-between items-center mb-2 z-10 relative">
                                    <div className="flex items-center gap-3">
                                        <div className="bg-slate-700 p-2 rounded-lg text-amber-500">
                                            <Ticket size={20} />
                                        </div>
                                        <div>
                                            <p className="font-bold text-white text-sm">{mission.description}</p>
                                            <div className="flex gap-2 mt-1 text-[10px] font-bold">
                                                <span className="text-purple-400">+{mission.xpReward} XP</span>
                                                <span className="text-yellow-400">+{mission.coinReward} Coins</span>
                                                {mission.gemReward > 0 && <span className="text-pink-400">+{mission.gemReward} Gems</span>}
                                            </div>
                                        </div>
                                    </div>
                                    {isComplete ? (
                                        mission.claimed ? (
                                            <CheckCircle className="text-slate-500" size={24} />
                                        ) : (
                                            <button
                                                onClick={() => onClaimBPMission(mission.id)}
                                                className="bg-green-500 hover:bg-green-400 text-white font-bold px-3 py-1 rounded-full text-xs shadow-lg animate-bounce"
                                            >
                                                Claim
                                            </button>
                                        )
                                    ) : (
                                        <div className="text-slate-500 text-xs">{Math.floor(progress)}%</div>
                                    )}
                                </div>
                                <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700/50">
                                    <div className={`h-full transition-all duration-500 ${isComplete ? 'bg-amber-500' : 'bg-slate-600'}`} style={{ width: `${progress}%` }}></div>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    );
};

export default QuestView;
