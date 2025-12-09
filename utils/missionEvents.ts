import { GoalType, PowerUpType } from '../types';

// --- MISSION EVENT SYSTEM ---
export interface MissionEvent {
    type: 'matchMade' | 'boosterCreated' | 'boosterUsed' | 'levelWon' | 'pointsGained' | 'gemDestroyed';
    payload: any;
}

export class MissionEventDispatcher {
    public listeners: Map<string, ((payload: any) => void)[]> = new Map();
    
    on(eventType: string, callback: (payload: any) => void) {
        if (!this.listeners.has(eventType)) {
            this.listeners.set(eventType, []);
        }
        this.listeners.get(eventType)!.push(callback);
        console.log(`[MISSION EVENT] Registered listener for ${eventType} (total: ${this.listeners.get(eventType)!.length})`);
    }
    
    off(eventType: string, callback: (payload: any) => void) {
        const callbacks = this.listeners.get(eventType);
        if (callbacks) {
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }
    
    emit(eventType: string, payload: any) {
        const callbacks = this.listeners.get(eventType);
        console.log(`[MISSION EVENT] Emitting ${eventType} with payload:`, payload, `(${callbacks?.length || 0} listeners)`);
        if (callbacks) {
            callbacks.forEach(callback => {
                try {
                    callback(payload);
                } catch (error) {
                    console.error(`[MISSION EVENT] Error in ${eventType} listener:`, error);
                }
            });
        }
    }
    
    clear() {
        this.listeners.clear();
    }
}

export const missionEvents = new MissionEventDispatcher();
