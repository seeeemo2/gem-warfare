import React, { useState } from 'react';
import { UserProgress } from '../types';
import { XP_TO_LEVEL_UP } from '../constants';
import { User, Trophy, Gift, Edit2, LogOut, Save, X, Shield, Star, Zap } from 'lucide-react';
import { audioManager } from '../utils/audioManager';
import { supabase } from '../utils/supabaseClient';

interface ProfileViewProps {
    user: UserProgress;
    onBack: () => void;
    onUpdateUser: (user: UserProgress) => void;
}

const ProfileView: React.FC<ProfileViewProps> = ({ user, onBack, onUpdateUser }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [newName, setNewName] = useState(user.username || 'Player');
    const [loading, setLoading] = useState(false);

    const nextLevelXp = XP_TO_LEVEL_UP(user.level);
    const progressPercent = Math.min(100, ((user.xp || 0) / nextLevelXp) * 100);

    const handleSaveName = () => {
        if (!newName.trim()) return;
        audioManager.playSFX('click');
        onUpdateUser({ ...user, username: newName.trim() });
        setIsEditing(false);
    };

    const handleLogout = async () => {
        audioManager.playSFX('click');
        await supabase.auth.signOut();
    };

    const handleLogin = () => {
        audioManager.playSFX('click');
        // For now, we'll just alert as we don't have a full login modal in this view
        // Ideally this would open a Login Modal
        alert("Please refresh to return to the login screen.");
        window.location.reload();
    };

    return (
        <div className="flex-1 flex flex-col bg-slate-900 text-white overflow-hidden relative">
            {/* Background Elements */}
            <div className="absolute top-0 left-0 w-full h-64 bg-gradient-to-b from-indigo-900/50 to-transparent pointer-events-none"></div>
            <div className="absolute -top-20 -right-20 w-64 h-64 bg-purple-600/20 rounded-full blur-3xl pointer-events-none"></div>

            {/* Header */}
            <div className="p-4 z-10 flex justify-between items-center">
                <button
                    onClick={() => { audioManager.playSFX('click'); onBack(); }}
                    className="bg-slate-800/80 backdrop-blur-md p-2 rounded-xl border border-slate-700 hover:bg-slate-700 transition-colors"
                >
                    <X size={24} className="text-slate-300" />
                </button>
                <h1 className="text-xl font-black tracking-wider uppercase text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">
                    Profile
                </h1>
                <div className="w-10"></div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center space-y-8 custom-scrollbar relative z-10">

                {/* Avatar & Name */}
                <div className="flex flex-col items-center">
                    <div className="relative group">
                        <div className="w-32 h-32 rounded-full bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 p-1 shadow-[0_0_30px_rgba(168,85,247,0.4)] animate-pulse-slow">
                            <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center overflow-hidden relative">
                                {user.picture ? (
                                    <img src={user.picture} alt="Avatar" className="w-full h-full object-cover" />
                                ) : (
                                    <User size={64} className="text-indigo-300" />
                                )}
                                {/* Guest Badge */}
                                {user.isGuest && (
                                    <div className="absolute bottom-0 w-full bg-slate-800/80 backdrop-blur-sm py-1 text-[10px] font-bold text-center text-slate-400 uppercase tracking-wider">
                                        Guest
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="absolute -bottom-2 -right-2 bg-yellow-500 text-slate-900 font-black w-10 h-10 rounded-xl flex items-center justify-center border-4 border-slate-900 shadow-lg transform rotate-3 group-hover:rotate-0 transition-transform">
                            {user.level}
                        </div>
                    </div>

                    <div className="mt-6 flex items-center gap-3">
                        {isEditing ? (
                            <div className="flex items-center gap-2 bg-slate-800 p-1 rounded-lg border border-indigo-500/50 shadow-lg animate-in fade-in slide-in-from-top-2">
                                <input
                                    type="text"
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    className="bg-transparent border-none outline-none text-white font-bold px-2 w-32 text-center"
                                    autoFocus
                                />
                                <button onClick={handleSaveName} className="p-2 bg-green-500 rounded-md hover:bg-green-400 text-slate-900"><Save size={16} /></button>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 group">
                                <h2 className="text-2xl font-black text-white tracking-tight">{user.username || 'Player'}</h2>
                                <button
                                    onClick={() => { setIsEditing(true); setNewName(user.username || ''); }}
                                    className="p-1.5 bg-slate-800 rounded-lg text-slate-400 opacity-0 group-hover:opacity-100 hover:text-white hover:bg-slate-700 transition-all"
                                >
                                    <Edit2 size={14} />
                                </button>
                            </div>
                        )}
                    </div>
                    <p className="text-slate-400 text-sm font-medium mt-1">
                        {user.isGuest ? 'Guest Account' : user.email || 'Verified Account'}
                    </p>
                </div>

                {/* Stats Grid */}
                <div className="w-full max-w-md grid grid-cols-2 gap-4">
                    {/* Level Progress */}
                    <div className="col-span-2 bg-slate-800/50 backdrop-blur-sm p-5 rounded-2xl border border-white/5 shadow-xl">
                        <div className="flex justify-between items-end mb-2">
                            <span className="text-slate-400 text-xs font-bold uppercase tracking-wider">XP Progress</span>
                            <span className="text-indigo-300 font-mono text-xs">{Math.floor(user.xp || 0)} / {nextLevelXp} XP</span>
                        </div>
                        <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-white/5 relative">
                            <div className="absolute inset-0 bg-indigo-500/20 animate-pulse"></div>
                            <div
                                className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.5)]"
                                style={{ width: `${progressPercent}%` }}
                            ></div>
                        </div>
                    </div>

                    {/* Map Progress */}
                    <div className="bg-slate-800/50 backdrop-blur-sm p-4 rounded-2xl border border-white/5 flex flex-col items-center justify-center gap-2 group hover:bg-slate-800 transition-colors">
                        <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                            <Trophy size={20} className="text-blue-400" />
                        </div>
                        <div className="text-center">
                            <div className="text-2xl font-black text-white">{user.maxMapLevel - 1}</div>
                            <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Levels Cleared</div>
                        </div>
                    </div>

                    {/* Stars */}
                    <div className="bg-slate-800/50 backdrop-blur-sm p-4 rounded-2xl border border-white/5 flex flex-col items-center justify-center gap-2 group hover:bg-slate-800 transition-colors">
                        <div className="w-10 h-10 rounded-full bg-yellow-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                            <Star size={20} className="text-yellow-400" />
                        </div>
                        <div className="text-center">
                            <div className="text-2xl font-black text-white">
                                {user.stars}
                            </div>
                            <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Total Stars</div>
                        </div>
                    </div>

                    {/* Battle Pass */}
                    <div className="bg-slate-800/50 backdrop-blur-sm p-4 rounded-2xl border border-white/5 flex flex-col items-center justify-center gap-2 group hover:bg-slate-800 transition-colors">
                        <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                            <Shield size={20} className="text-green-400" />
                        </div>
                        <div className="text-center">
                            <div className="text-2xl font-black text-white">{user.bpLevel}</div>
                            <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Battle Pass Lvl</div>
                        </div>
                    </div>

                    {/* Power Ups */}
                    <div className="bg-slate-800/50 backdrop-blur-sm p-4 rounded-2xl border border-white/5 flex flex-col items-center justify-center gap-2 group hover:bg-slate-800 transition-colors">
                        <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                            <Zap size={20} className="text-red-400" />
                        </div>
                        <div className="text-center">
                            <div className="text-2xl font-black text-white">
                                {(Object.values(user.inventory) as number[]).reduce((a, b) => a + b, 0)}
                            </div>
                            <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Boosters Owned</div>
                        </div>
                    </div>
                </div>

                {/* Account Actions */}
                <div className="w-full max-w-md space-y-3 mt-auto">
                    {user.isGuest ? (
                        <button
                            onClick={handleLogin}
                            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-4 rounded-xl shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-95"
                        >
                            <User size={20} />
                            Sign In / Register
                        </button>
                    ) : (
                        <button
                            onClick={handleLogout}
                            className="w-full bg-slate-800 hover:bg-red-900/50 border border-slate-700 hover:border-red-500/50 text-slate-300 hover:text-red-200 font-bold py-4 rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95"
                        >
                            <LogOut size={20} />
                            Sign Out
                        </button>
                    )}

                    <p className="text-center text-xs text-slate-500 font-mono">
                        User ID: {user.user_id?.substring(0, 8) || 'GUEST'} • v1.2.0
                    </p>
                </div>
            </div>
        </div>
    );
};

export default ProfileView;
