import { UserProgress, GameEvent, PowerUpType, Tile, GemType, ObstacleType } from '../types';
import { BOSS_ATTEMPTS_PER_DAY, BOSS_STATS } from '../constants';

const DEFAULT_EVENTS: GameEvent[] = [
    {
        id: 'boss-fight',
        name: 'Boss Fight Weekly',
        description: 'Challenge the Ancient Titan! Defeat the boss to earn exclusive rewards and bragging rights.',
        rewards: { coins: 2000, gems: 200, boosters: { COLOR_DRAIN: 2 } },
        startTime: Date.now(),
        endTime: Date.now() + (48 * 60 * 60 * 1000),
        active: true,
        type: 'boss'
    },
    {
        id: 'monthly-mega',
        name: 'Monthly Mega Event',
        description: 'The biggest event of the month! Massive rewards, special challenges, and exclusive content.',
        rewards: { coins: 5000, gems: 500, boosters: { BOMB: 20, ELECTRIC: 20, COLOR_DRAIN: 10 } },
        startTime: Date.now() + (30 * 24 * 60 * 60 * 1000),
        endTime: Date.now() + (32 * 24 * 60 * 60 * 1000),
        active: false,
        type: 'special'
    }
];

export const getAllEvents = (): GameEvent[] => {
    return DEFAULT_EVENTS;
};

export const getActiveEvents = (): GameEvent[] => {
    const now = Date.now();
    return DEFAULT_EVENTS.filter(event =>
        event.active === true &&
        event.startTime <= now &&
        event.endTime > now
    ).map(event => ({ ...event, active: true }));
};

export const getPriorityActiveEvent = (): GameEvent | null => {
    const activeEvents = getActiveEvents();
    if (activeEvents.length === 0) return null;

    // Priority order: Boss Fight only
    const priorityOrder = ['boss-fight'];

    for (const eventId of priorityOrder) {
        const event = activeEvents.find(e => e.id === eventId);
        if (event) return event;
    }

    // Return first available event if no priority events found
    return activeEvents[0];
};

export const getUpcomingEvents = (): GameEvent[] => {
    const now = Date.now();
    return DEFAULT_EVENTS.filter(event => event.startTime > now);
};

export const activateEvent = (user: UserProgress, eventId: string): UserProgress => {
    const event = DEFAULT_EVENTS.find(e => e.id === eventId);
    if (!event) return user;

    const now = Date.now();
    const activeEvent: GameEvent = {
        ...event,
        active: true,
        startTime: now,
        endTime: now + (48 * 60 * 60 * 1000) // 48 hours from activation
    };

    return {
        ...user,
        currentEvent: activeEvent,
        currentActiveEvents: [activeEvent]
    };
};

export const isEventActive = (user: UserProgress, eventId?: string): boolean => {
    if (!user.currentEvent?.active) return false;
    if (eventId && user.currentEvent.id !== eventId) return false;

    // Check if event has expired
    if (Date.now() > user.currentEvent.endTime) {
        return false;
    }

    return true;
};

export const getActiveUserEvent = (user: UserProgress): GameEvent | null => {
    if (!user.currentEvent?.active) return null;

    // Check if event has expired
    if (Date.now() > user.currentEvent.endTime) {
        return null;
    }

    return user.currentEvent;
};

export const updateEventStatus = (user: UserProgress): UserProgress => {
    const updatedUser = { ...user };

    // Check if user's current event is still valid
    if (user.currentEvent) {
        const isExpired = Date.now() > user.currentEvent.endTime;

        if (isExpired) {
            // Event ended, grant rewards
            const endedEvent = DEFAULT_EVENTS.find(e => e.id === user.currentEvent?.id);
            if (endedEvent) {
                // Grant rewards
                updatedUser.inventory = {
                    ...updatedUser.inventory,
                    BOMB: (updatedUser.inventory?.BOMB || 0) + (endedEvent.rewards.boosters.BOMB || 0),
                    ELECTRIC: (updatedUser.inventory?.ELECTRIC || 0) + (endedEvent.rewards.boosters.ELECTRIC || 0),
                    COLOR_DRAIN: (updatedUser.inventory?.COLOR_DRAIN || 0) + (endedEvent.rewards.boosters.COLOR_DRAIN || 0)
                };

                // Track XP bonus event
                updatedUser.xpBonusEvents = [...(updatedUser.xpBonusEvents || []), `${endedEvent.name} Completed`];
            }

            // Clear expired event
            updatedUser.currentEvent = undefined;
            updatedUser.currentActiveEvents = [];
        }
    }

    // Check and reset boss attempts daily
    const now = new Date();
    const lastReset = user.bossLastResetTimestamp || 0;
    const lastResetDate = new Date(lastReset);

    // Check if it's a different day
    const isNextDay = now.getDate() !== lastResetDate.getDate() || 
                      now.getMonth() !== lastResetDate.getMonth() || 
                      now.getFullYear() !== lastResetDate.getFullYear();

    if (isNextDay) {
        // Reset attempts at midnight
        updatedUser.bossAttempts = BOSS_ATTEMPTS_PER_DAY;
        updatedUser.bossLastResetTimestamp = now.getTime();
    }

    return updatedUser;
};

export const getBossAttemptsRemaining = (user: UserProgress): number => {
    const now = new Date();
    const lastReset = user.bossLastResetTimestamp || 0;
    const lastResetDate = new Date(lastReset);

    const isNextDay = now.getDate() !== lastResetDate.getDate() || 
                      now.getMonth() !== lastResetDate.getMonth() || 
                      now.getFullYear() !== lastResetDate.getFullYear();

    // Check if attempts need to be reset
    if (isNextDay) {
        return BOSS_ATTEMPTS_PER_DAY;
    }

    return user.bossAttempts ?? BOSS_ATTEMPTS_PER_DAY;
};

export const useBossAttempt = (user: UserProgress): UserProgress => {
    const updatedUser = { ...user };
    const now = new Date();
    const lastReset = user.bossLastResetTimestamp || 0;
    const lastResetDate = new Date(lastReset);
    
    const isNextDay = now.getDate() !== lastResetDate.getDate() || 
                      now.getMonth() !== lastResetDate.getMonth() || 
                      now.getFullYear() !== lastResetDate.getFullYear();

    let currentAttempts = user.bossAttempts ?? BOSS_ATTEMPTS_PER_DAY;

    // If it's a new day, reset attempts first
    if (isNextDay) {
        currentAttempts = BOSS_ATTEMPTS_PER_DAY;
        updatedUser.bossLastResetTimestamp = now.getTime();
    }

    if (currentAttempts > 0) {
        updatedUser.bossAttempts = currentAttempts - 1;
    }

    return updatedUser;
};

export const checkAndEndEvent = (user: UserProgress): UserProgress => {
    return updateEventStatus(user);
};

export const checkEventStatus = (user: UserProgress): UserProgress => {
    return updateEventStatus(user);
};

export const triggerFreeBombChance = (matchLength: number, board: Tile[][]): { r: number, c: number } | null => {
    // Bomb Frenzy removed - no more free bombs
    return null;
};

export const createBombFrenzyLevel = (): any => {
    // Bomb Frenzy removed - return null
    return null;
};

export const getEventTimeRemaining = (event: GameEvent): string => {
    const remaining = event.endTime - Date.now();
    const hours = Math.floor(remaining / (60 * 60 * 1000));
    const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));

    if (hours > 0) {
        return `${hours}h ${minutes}m`;
    } else {
        return `${minutes}m`;
    }
};

export const getCurrentEventObjective = (user: UserProgress): { title: string; current: number; target: number; completed: boolean } | null => {
    const activeEvent = getActiveUserEvent(user);
    if (!activeEvent) return null;

    // Only Boss Fight remains - no objectives for Boss Fight
    return null;
};

export const updateEventProgress = (user: UserProgress, eventId: string, amount: number): UserProgress => {
    // Only Boss Fight remains - no progress tracking needed
    return user;
};
export const saveBossProgress = (user: UserProgress, hp: number): UserProgress => {
    return {
        ...user,
        bossState: {
            ...user.bossState,
            currentHp: hp
        }
    };
};

export const resetBossProgress = (user: UserProgress): UserProgress => {
    return {
        ...user,
        bossState: {
            ...user.bossState,
            currentHp: BOSS_STATS.BOSS_MAX_HP
        }
    };
};

export const loadBossProgress = (user: UserProgress): number => {
    return user.bossState?.currentHp ?? BOSS_STATS.BOSS_MAX_HP;
};
