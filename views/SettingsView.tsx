import React from 'react';
import { UserProgress } from '../types';
import { ChevronLeft, Volume2, VolumeX, Music, Music2 } from 'lucide-react';
import { audioManager } from '../utils/audioManager';

interface SettingsViewProps {
    user: UserProgress;
    onBack: () => void;
}

const SettingsView: React.FC<SettingsViewProps> = ({ user, onBack }) => {
    const [musicVolume, setMusicVolume] = React.useState(0.5);
    const [sfxVolume, setSfxVolume] = React.useState(0.5);

    React.useEffect(() => {
        audioManager.init();
    }, []);

    const handleMusicVolumeChange = (value: number) => {
        setMusicVolume(value);
        audioManager.setMusicVolume(value);
    };

    const handleSfxVolumeChange = (value: number) => {
        setSfxVolume(value);
        audioManager.setSFXVolume(value);
    };

    const toggleMusic = () => {
        const newVolume = musicVolume > 0 ? 0 : 0.5;
        handleMusicVolumeChange(newVolume);
    };

    const toggleSfx = () => {
        const newVolume = sfxVolume > 0 ? 0 : 0.5;
        handleSfxVolumeChange(newVolume);
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 p-4">
            <div className="max-w-md mx-auto">
                <div className="flex items-center mb-6">
                    <button
                        onClick={onBack}
                        className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
                    >
                        <ChevronLeft className="w-6 h-6 text-white" />
                    </button>
                    <h1 className="text-2xl font-bold text-white ml-4">Settings</h1>
                </div>

                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 space-y-6">
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                                {musicVolume > 0 ? (
                                    <Music className="w-6 h-6 text-white" />
                                ) : (
                                    <Music2 className="w-6 h-6 text-gray-400" />
                                )}
                                <span className="text-white font-medium">Music</span>
                            </div>
                            <button
                                onClick={toggleMusic}
                                className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
                            >
                                {musicVolume > 0 ? (
                                    <Volume2 className="w-5 h-5 text-white" />
                                ) : (
                                    <VolumeX className="w-5 h-5 text-gray-400" />
                                )}
                            </button>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between text-sm text-white/70">
                                <span>Music Volume</span>
                                <span>{Math.round(musicVolume * 100)}%</span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.1"
                                value={musicVolume}
                                onChange={(e) => handleMusicVolumeChange(parseFloat(e.target.value))}
                                className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer"
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                                {sfxVolume > 0 ? (
                                    <Volume2 className="w-6 h-6 text-white" />
                                ) : (
                                    <VolumeX className="w-6 h-6 text-gray-400" />
                                )}
                                <span className="text-white font-medium">Sound Effects</span>
                            </div>
                            <button
                                onClick={toggleSfx}
                                className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
                            >
                                {sfxVolume > 0 ? (
                                    <Volume2 className="w-5 h-5 text-white" />
                                ) : (
                                    <VolumeX className="w-5 h-5 text-gray-400" />
                                )}
                            </button>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between text-sm text-white/70">
                                <span>SFX Volume</span>
                                <span>{Math.round(sfxVolume * 100)}%</span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.1"
                                value={sfxVolume}
                                onChange={(e) => handleSfxVolumeChange(parseFloat(e.target.value))}
                                className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer"
                            />
                        </div>
                    </div>

                    <div className="pt-4 border-t border-white/20">
                        <div className="text-center text-white/70 text-sm">
                            <p>Match 3 Game</p>
                            <p className="text-xs mt-1">Version 1.0.0</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SettingsView;
