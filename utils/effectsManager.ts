import { useState, useCallback, useRef, useEffect } from 'react';

export interface FloatingText {
    id: number;
    x: number;
    y: number;
    text: string;
    color: string;
}

export interface Particle {
    id: number;
    x: number;
    y: number;
    color: string;
    velocity: { x: number, y: number };
    life: number;
}

export const useEffectsManager = () => {
    const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
    const [particles, setParticles] = useState<Particle[]>([]);
    const [screenShakeIntensity, setScreenShakeIntensity] = useState(0);
    const [isCinematicMode, setIsCinematicMode] = useState(false);
    const [redVignette, setRedVignette] = useState(false);

    const nextId = useRef(0);

    const spawnFloatingText = useCallback((x: number, y: number, text: string, color: string = '#fff') => {
        const id = nextId.current++;
        setFloatingTexts(prev => [...prev, { id, x, y, text, color }]);

        // Auto-remove after animation
        setTimeout(() => {
            setFloatingTexts(prev => prev.filter(t => t.id !== id));
        }, 1200);
    }, []);

    const spawnParticles = useCallback((x: number, y: number, color: string, count: number = 10) => {
        const newParticles: Particle[] = [];
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 5 + 2;
            newParticles.push({
                id: nextId.current++,
                x,
                y,
                color,
                velocity: {
                    x: Math.cos(angle) * speed,
                    y: Math.sin(angle) * speed
                },
                life: 1.0
            });
        }
        setParticles(prev => [...prev, ...newParticles]);
    }, []);

    const triggerScreenShake = useCallback((intensity: number = 1) => {
        setScreenShakeIntensity(intensity);
        setTimeout(() => setScreenShakeIntensity(0), 400);
    }, []);

    const triggerDamageVignette = useCallback(() => {
        setRedVignette(true);
        setTimeout(() => setRedVignette(false), 500);
    }, []);

    const triggerCinematic = useCallback((duration: number = 2000) => {
        setIsCinematicMode(true);
        setTimeout(() => setIsCinematicMode(false), duration);
    }, []);

    // Particle Loop
    useEffect(() => {
        if (particles.length === 0) return;

        const interval = setInterval(() => {
            setParticles(prev => prev
                .map(p => ({
                    ...p,
                    x: p.x + p.velocity.x,
                    y: p.y + p.velocity.y,
                    life: p.life - 0.05,
                    velocity: { x: p.velocity.x * 0.95, y: p.velocity.y * 0.95 + 0.2 } // Friction + Gravity
                }))
                .filter(p => p.life > 0)
            );
        }, 16);

        return () => clearInterval(interval);
    }, [particles.length]);

    return {
        floatingTexts,
        particles,
        screenShakeIntensity,
        isCinematicMode,
        redVignette,
        spawnFloatingText,
        spawnParticles,
        triggerScreenShake,
        triggerDamageVignette,
        triggerCinematic
    };
};
