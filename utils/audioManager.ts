// Procedural Audio Generator - No files needed
import backgroundMusicUrl from '../Spring-field-(chosic.com).mp3?url';
import bombUrl from '../Bomb.mp3?url';
import electricUrl from '../electric.mp3?url';
import colorBombUrl from '../colors.mp3?url';
import rocketsUrl from '../rockets.mp3?url';
import machinegunUrl from '../machinegun.mp3?url';
import orbUrl from '../orb.mp3?url';
import laserUrl from '../laser.mp3?url';

class WebAudioGenerator {
    public ctx: AudioContext;

    constructor() {
        this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }

    playTone(frequency: number, duration: number, volume: number = 0.3) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.frequency.value = frequency;
        gain.gain.value = volume;

        osc.start(this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        osc.stop(this.ctx.currentTime + duration);
    }

    playClick() {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.frequency.value = 800;
        gain.gain.value = 0.1;
        osc.start(this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.05);
        osc.stop(this.ctx.currentTime + 0.05);
    }

    playMatch3() {
        this.playTone(523, 0.1, 0.2); // C5
    }

    playMatch4() {
        this.playTone(659, 0.15, 0.25); // E5
        setTimeout(() => this.playTone(784, 0.1, 0.2), 50); // G5
    }

    playMatch5() {
        this.playTone(523, 0.1, 0.2);
        setTimeout(() => this.playTone(659, 0.1, 0.2), 50);
        setTimeout(() => this.playTone(784, 0.15, 0.25), 100);
    }

    playSwap() {
        this.playTone(440, 0.08, 0.15);
    }

    playInvalid() {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.frequency.value = 200;
        gain.gain.value = 0.2;
        osc.start(this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.2);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
        osc.stop(this.ctx.currentTime + 0.2);
    }

    playGemFall() {
        this.playTone(600, 0.08, 0.1);
    }

    playRocket() {
        for (let i = 0; i < 5; i++) {
            setTimeout(() => {
                this.playTone(800 - i * 100, 0.05, 0.15);
            }, i * 30);
        }
    }
}

export class AudioManager {
    private musicVolume: number = 0.5;
    private sfxVolume: number = 0.5;
    private generator: WebAudioGenerator;
    private musicGain: GainNode;
    private musicSource: AudioBufferSourceNode | null = null;

    // Audio Buffers
    private backgroundBuffer: AudioBuffer | null = null;
    private bombBuffer: AudioBuffer | null = null;
    private electricBuffer: AudioBuffer | null = null;
    private colorBombBuffer: AudioBuffer | null = null;
    private rocketsBuffer: AudioBuffer | null = null;
    private machinegunBuffer: AudioBuffer | null = null;
    private orbBuffer: AudioBuffer | null = null;
    private laserBuffer: AudioBuffer | null = null;

    private loadingPromise: Promise<void> | null = null;
    private requestedAutoPlay: boolean = false;

    constructor() {
        this.generator = new WebAudioGenerator();
        this.musicGain = this.generator.ctx.createGain();
        this.musicGain.gain.value = this.musicVolume;
        this.musicGain.connect(this.generator.ctx.destination);
    }

    private async loadBuffer(url: string): Promise<AudioBuffer | null> {
        try {
            const response = await fetch(url);
            const arrayBuffer = await response.arrayBuffer();
            return await this.generator.ctx.decodeAudioData(arrayBuffer);
        } catch (error) {
            console.error(`Failed to load audio from ${url}`, error);
            return null;
        }
    }

    init() {
        if (this.loadingPromise) {
            return this.loadingPromise;
        }

        this.loadingPromise = (async () => {
            try {
                // Load Background Music
                this.backgroundBuffer = await this.loadBuffer(backgroundMusicUrl);

                // Load SFX
                this.bombBuffer = await this.loadBuffer(bombUrl);
                this.electricBuffer = await this.loadBuffer(electricUrl);
                this.colorBombBuffer = await this.loadBuffer(colorBombUrl);
                this.rocketsBuffer = await this.loadBuffer(rocketsUrl);
                this.machinegunBuffer = await this.loadBuffer(machinegunUrl);
                this.orbBuffer = await this.loadBuffer(orbUrl);
                this.laserBuffer = await this.loadBuffer(laserUrl);
            } catch (error) {
                console.error('Failed to init audio', error);
            }
        })();

        return this.loadingPromise;
    }

    playBackgroundMusic() {
        if (this.musicSource) {
            this.updateMusicGain(this.musicVolume, 0.2);
            return;
        }

        if (!this.backgroundBuffer) {
            this.requestedAutoPlay = true;
            this.init()?.then(() => {
                if (this.requestedAutoPlay) {
                    this.requestedAutoPlay = false;
                    this.playBackgroundMusic();
                }
            });
            return;
        }

        this.requestedAutoPlay = false;
        this.ensureContextRunning();

        const source = this.generator.ctx.createBufferSource();
        source.buffer = this.backgroundBuffer;
        source.loop = true;
        source.connect(this.musicGain);

        const now = this.generator.ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setValueAtTime(0.0001, now);
        this.musicGain.gain.linearRampToValueAtTime(Math.max(0.0001, this.musicVolume), now + 0.7);

        source.start();
        source.onended = () => {
            if (this.musicSource === source) {
                this.musicSource = null;
            }
        };

        this.musicSource = source;
    }

    stopBackgroundMusic() {
        if (!this.musicSource) return;

        const ctx = this.generator.ctx;
        const source = this.musicSource;
        this.musicSource = null;

        this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
        this.musicGain.gain.setValueAtTime(this.musicGain.gain.value || 0.0001, ctx.currentTime);
        this.musicGain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.5);

        setTimeout(() => {
            try {
                source.stop();
            } catch (err) {
                console.warn('Background music stop error:', err);
            }
        }, 520);
    }

    private playBuffer(buffer: AudioBuffer | null) {
        if (this.sfxVolume === 0 || !buffer) return;

        const source = this.generator.ctx.createBufferSource();
        source.buffer = buffer;

        const gain = this.generator.ctx.createGain();
        gain.gain.value = this.sfxVolume;

        source.connect(gain);
        gain.connect(this.generator.ctx.destination);
        source.start(0);
    }

    playSFX(soundName: string) {
        // Ensure context is running on user interaction
        if (this.generator.ctx.state === 'suspended') {
            this.generator.ctx.resume().catch(() => { });
        }

        if (this.sfxVolume === 0) return;

        switch (soundName) {
            case 'click': this.generator.playClick(); break;
            case 'match3': this.generator.playMatch3(); break;
            case 'match4': this.generator.playMatch4(); break;
            case 'match5': this.generator.playMatch5(); break;
            case 'swap': this.generator.playSwap(); break;
            case 'invalid': this.generator.playInvalid(); break;
            case 'gem_fall': this.generator.playGemFall(); break;

            // Replaced Procedural Sounds with Files
            case 'bomb':
                if (this.bombBuffer) this.playBuffer(this.bombBuffer);
                break;
            case 'lightning': // Maps to Electric Booster
                if (this.electricBuffer) this.playBuffer(this.electricBuffer);
                break;
            case 'colorbomb':
                if (this.colorBombBuffer) this.playBuffer(this.colorBombBuffer);
                break;

            case 'rocket': this.generator.playRocket(); break;
            case 'rockets':
                if (this.rocketsBuffer) this.playBuffer(this.rocketsBuffer);
                break;
            case 'machinegun':
                if (this.machinegunBuffer) this.playBuffer(this.machinegunBuffer);
                break;
            case 'orb':
                if (this.orbBuffer) this.playBuffer(this.orbBuffer);
                break;
            case 'laser':
                if (this.laserBuffer) this.playBuffer(this.laserBuffer);
                break;
            case 'shuffle': this.generator.playSwap(); break;
            case 'ultimate': this.generator.playRocket(); break;
            default: this.generator.playClick();
        }
    }

    setMusicVolume(value: number) {
        this.musicVolume = Math.max(0, Math.min(1, value));
        if (this.musicSource) {
            this.updateMusicGain(this.musicVolume, 0.3);
        } else {
            this.musicGain.gain.value = this.musicVolume;
        }
    }

    setSFXVolume(value: number) {
        this.sfxVolume = Math.max(0, Math.min(1, value));
    }

    private ensureContextRunning() {
        if (this.generator.ctx.state === 'suspended') {
            this.generator.ctx.resume();
        }
    }

    private updateMusicGain(target: number, rampSeconds: number) {
        const ctx = this.generator.ctx;
        const safeTarget = Math.max(0.0001, target);
        this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
        this.musicGain.gain.setValueAtTime(this.musicGain.gain.value || safeTarget, ctx.currentTime);
        this.musicGain.gain.linearRampToValueAtTime(safeTarget, ctx.currentTime + rampSeconds);
    }

    private previousMusicVol = 0.5;
    private previousSfxVol = 0.5;

    muteAll(muted: boolean) {
        if (muted) {
            this.previousMusicVol = this.musicVolume;
            this.previousSfxVol = this.sfxVolume;
            this.setMusicVolume(0);
            this.setSFXVolume(0);
        } else {
            this.setMusicVolume(this.previousMusicVol);
            this.setSFXVolume(this.previousSfxVol);
        }
    }
}

export const audioManager = new AudioManager();
