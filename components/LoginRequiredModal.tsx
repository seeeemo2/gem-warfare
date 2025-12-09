import React from 'react';
import { Lock, LogIn, UserPlus, X } from 'lucide-react';
import { audioManager } from '../utils/audioManager';

interface LoginRequiredModalProps {
    onClose: () => void;
    onLogin: () => void;
}

const LoginRequiredModal: React.FC<LoginRequiredModalProps> = ({ onClose, onLogin }) => {
    return (
        <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in zoom-in duration-200">
            <div className="bg-slate-900 p-8 rounded-2xl border-2 border-slate-700 shadow-2xl text-center max-w-sm w-full relative">

                {/* Close Button */}
                <button
                    onClick={() => { audioManager.playSFX('click'); onClose(); }}
                    className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors"
                >
                    <X size={24} />
                </button>

                {/* Icon */}
                <div className="mb-6 flex justify-center">
                    <div className="relative">
                        <div className="absolute inset-0 bg-indigo-500 rounded-full blur-xl opacity-20 animate-pulse"></div>
                        <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center border-2 border-slate-600 shadow-xl relative z-10">
                            <Lock size={32} className="text-slate-400" />
                        </div>
                        <div className="absolute -bottom-1 -right-1 bg-indigo-500 rounded-full p-2 border-4 border-slate-900 z-20">
                            <LogIn size={16} className="text-white" />
                        </div>
                    </div>
                </div>

                {/* Content */}
                <h2 className="text-2xl font-black text-white mb-2">Account Required</h2>
                <p className="text-slate-400 mb-8 leading-relaxed">
                    You need to be logged in to make purchases and save your progress securely.
                </p>

                {/* Actions */}
                <div className="space-y-3">
                    <button
                        onClick={() => { audioManager.playSFX('click'); onLogin(); }}
                        className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:brightness-110 text-white font-bold py-4 rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95"
                    >
                        <LogIn size={20} />
                        <span>Sign In / Register</span>
                    </button>

                    <button
                        onClick={() => { audioManager.playSFX('click'); onClose(); }}
                        className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-3 rounded-xl transition-colors"
                    >
                        Maybe Later
                    </button>
                </div>

                <div className="mt-6 text-xs text-slate-500">
                    Signing in ensures you never lose your purchases!
                </div>
            </div>
        </div>
    );
};

export default LoginRequiredModal;
