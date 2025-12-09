import React, { useEffect, useState } from 'react';
import { POWERUP_IMAGES } from '../constants';
import { PowerUpType } from '../types';

interface IntroAnimationProps {
    onComplete: () => void;
}

const IntroAnimation: React.FC<IntroAnimationProps> = ({ onComplete }) => {
    const [phase, setPhase] = useState<'gems' | 'collision' | 'logo' | 'finished'>('gems');

    useEffect(() => {
        // Phase 1: Gems float (0-1.5s)
        // Phase 2: Collision (1.5s)
        const collisionTimer = setTimeout(() => {
            setPhase('collision');
        }, 1500);

        // Phase 3: Logo Reveal (1.7s - allowing 200ms for collision/flash)
        const logoTimer = setTimeout(() => {
            setPhase('logo');
        }, 1700);

        // Phase 4: Complete (4s)
        const completeTimer = setTimeout(() => {
            setPhase('finished');
            onComplete();
        }, 4000);

        return () => {
            clearTimeout(collisionTimer);
            clearTimeout(logoTimer);
            clearTimeout(completeTimer);
        };
    }, [onComplete]);

    if (phase === 'finished') return null;

    return (
        <div className="intro-overlay">
            {phase === 'gems' || phase === 'collision' ? (
                <div className={`gems-container ${phase === 'collision' ? 'imploding' : ''}`}>
                    <div className="intro-gem bomb">
                        <img src={POWERUP_IMAGES[PowerUpType.BOMB]} alt="Bomb" />
                    </div>
                    <div className="intro-gem color-bomb">
                        <img src={POWERUP_IMAGES[PowerUpType.COLOR_DRAIN]} alt="Color Bomb" />
                    </div>
                    <div className="intro-gem electric">
                        <img src={POWERUP_IMAGES[PowerUpType.ELECTRIC]} alt="Electric" />
                    </div>
                </div>
            ) : null}

            {phase === 'collision' && (
                <div className="intro-flash" />
            )}

            <div className={`intro-logo-container ${phase === 'logo' ? 'visible' : ''}`}>
                <div className="logo-glow" />
                {/* Try to use the uploaded logo if available, otherwise fallback to text/generic */}
                {/* Assuming the user might name it 'logo.png' in public or we use text */}
                <div className="game-logo">
                    {/* Official Game Logo */}
                     <img 
                        src="https://i.postimg.cc/Dwdgq9Qr/Chat-GPT-Image-7-dysmbr-2025-11-21-12-m.png" 
                        alt="Gem Warfare" 
                        onError={(e) => {
                            // Fallback if image fails
                            e.currentTarget.style.display = 'none';
                            e.currentTarget.parentElement?.classList.add('text-logo');
                        }} 
                        className="logo-img"
                    />
                    <span className="logo-text">GEM WARFARE</span>
                </div>
                <div className="particles">
                    {[...Array(20)].map((_, i) => (
                        <div key={i} className="particle" style={{
                            '--delay': `${Math.random() * 0.5}s`,
                            '--x': `${(Math.random() - 0.5) * 200}px`,
                            '--y': `${(Math.random() - 0.5) * 200}px`,
                            '--color': ['#ff0000', '#00ff00', '#0000ff', '#ffff00'][Math.floor(Math.random() * 4)]
                        } as React.CSSProperties} />
                    ))}
                </div>
            </div>
        </div>
    );
};

export default IntroAnimation;
