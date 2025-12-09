import { UserProgress, PowerUpType, UltimateType } from '../types';
import { savePlayer, loadPlayer as loadPlayerFromDb } from './supabaseClient';
import { DEFAULT_USER } from '../constants';
import React from 'react';

// --- CURRENCY SANITIZATION ---

/**
 * Sanitizes currency values to ensure they are always valid numbers
 * Prevents NaN, undefined, and negative values
 */
export const sanitizeCurrency = (player: any): { coins: number; gems: number } => {
  return {
    coins: Math.max(0, Number(player?.coins ?? 0)),
    gems: Math.max(0, Number(player?.gems ?? 0))
  };
};

/**
 * Validates if a player has sufficient currency for a transaction
 */
export const canAfford = (player: UserProgress, cost: { coins?: number; gems?: number }): boolean => {
  const currency = sanitizeCurrency(player);
  const coinCost = Number(cost.coins ?? 0);
  const gemCost = Number(cost.gems ?? 0);
  
  return currency.coins >= coinCost && currency.gems >= gemCost;
};

/**
 * Safely adds currency to player state
 */
export const addCurrency = (player: UserProgress, amount: { coins?: number; gems?: number }): UserProgress => {
  const currency = sanitizeCurrency(player);
  const coinAmount = Math.max(0, Number(amount.coins ?? 0));
  const gemAmount = Math.max(0, Number(amount.gems ?? 0));
  
  return {
    ...player,
    coins: currency.coins + coinAmount,
    gems: currency.gems + gemAmount
  };
};

/**
 * Safely subtracts currency from player state with validation
 */
export const spendCurrency = (player: UserProgress, cost: { coins?: number; gems?: number }): UserProgress | null => {
  if (!canAfford(player, cost)) {
    return null; // Cannot afford
  }
  
  const currency = sanitizeCurrency(player);
  const coinCost = Number(cost.coins ?? 0);
  const gemCost = Number(cost.gems ?? 0);
  
  return {
    ...player,
    coins: currency.coins - coinCost,
    gems: currency.gems - gemCost
  };
};

// Safely merge player states, preserving existing values
export const mergePlayerState = (oldPlayer: UserProgress, newData: Partial<UserProgress>): UserProgress => {
  // Sanitize currency values first
  const oldCurrency = sanitizeCurrency(oldPlayer);
  const newCurrency = sanitizeCurrency(newData);
  
  const merged: UserProgress = {
    ...DEFAULT_USER, // Start with default values
    ...oldPlayer,    // Override with existing player data
    ...newData,      // Apply new data
    // Ensure currency values are properly merged and sanitized
    coins: Math.max(oldCurrency.coins, newCurrency.coins),
    gems: Math.max(oldCurrency.gems, newCurrency.gems),
    xp: Number(newData.xp ?? oldPlayer.xp ?? 0),
    stars: Number(newData.stars ?? oldPlayer.stars ?? 0),
    level: Number(newData.level ?? oldPlayer.level ?? 1),
    lives: Number(newData.lives ?? oldPlayer.lives ?? 5),
    maxLives: Number(newData.maxLives ?? oldPlayer.maxLives ?? 5),
    // Preserve arrays and objects
    completedLevels: Array.isArray(newData.completedLevels) 
      ? [...new Set([...oldPlayer.completedLevels, ...newData.completedLevels])] 
      : oldPlayer.completedLevels,
    inventory: {
      ...DEFAULT_USER.inventory,
      ...oldPlayer.inventory,
      ...newData.inventory,
    },
    // Preserve boss state
    bossState: newData.bossState || oldPlayer.bossState || DEFAULT_USER.bossState,
    // Preserve battle pass data
    bpLevel: Number(newData.bpLevel ?? oldPlayer.bpLevel ?? 1),
    bpXp: Number(newData.bpXp ?? oldPlayer.bpXp ?? 0),
    bpMissions: newData.bpMissions || oldPlayer.bpMissions || [],
    // Preserve other important state
    lastLifeRegen: newData.lastLifeRegen ?? oldPlayer.lastLifeRegen ?? Date.now(),
    infiniteHearts: newData.infiniteHearts ?? oldPlayer.infiniteHearts ?? false,
    subscriptionActive: newData.subscriptionActive ?? oldPlayer.subscriptionActive ?? false,
    subscriptionExpiresAt: newData.subscriptionExpiresAt ?? oldPlayer.subscriptionExpiresAt ?? 0,
    lastDailySubscriptionReward: newData.lastDailySubscriptionReward ?? oldPlayer.lastDailySubscriptionReward ?? 0,
    lastFreeLuckySpin: newData.lastFreeLuckySpin ?? oldPlayer.lastFreeLuckySpin ?? 0,
    lastBossFight: newData.lastBossFight ?? oldPlayer.lastBossFight ?? 0,
    maxMapLevel: Math.max(
      newData.maxMapLevel ?? 0,
      oldPlayer.maxMapLevel ?? 1,
      1
    ),
    isPremiumPass: newData.isPremiumPass ?? oldPlayer.isPremiumPass ?? false,
    bpClaimedFree: newData.bpClaimedFree || oldPlayer.bpClaimedFree || [],
    bpClaimedPremium: newData.bpClaimedPremium || oldPlayer.bpClaimedPremium || [],
    lastDailyLoginReward: newData.lastDailyLoginReward ?? oldPlayer.lastDailyLoginReward ?? 0,
    dailyLoginStreak: newData.dailyLoginStreak ?? oldPlayer.dailyLoginStreak ?? 0,
    dailyLoginDay: newData.dailyLoginDay ?? oldPlayer.dailyLoginDay ?? 1,
    lastDailyClaimTimestamp: newData.lastDailyClaimTimestamp ?? oldPlayer.lastDailyClaimTimestamp ?? 0,
    currentWeeklyGoldBase: newData.currentWeeklyGoldBase ?? oldPlayer.currentWeeklyGoldBase ?? 2000,
    currentWeeklyBoosterBase: newData.currentWeeklyBoosterBase ?? oldPlayer.currentWeeklyBoosterBase ?? 5,
    currentCycleMultiplierGold: newData.currentCycleMultiplierGold ?? oldPlayer.currentCycleMultiplierGold ?? 1,
    currentCycleMultiplierBoosters: newData.currentCycleMultiplierBoosters ?? oldPlayer.currentCycleMultiplierBoosters ?? 1,
    unlockedUltimates: newData.unlockedUltimates || oldPlayer.unlockedUltimates || [/* default ultimates */],
    selectedUltimate: newData.selectedUltimate || oldPlayer.selectedUltimate || UltimateType.MISSILE,
    currentEvent: newData.currentEvent ?? oldPlayer.currentEvent,
    currentActiveEvents: newData.currentActiveEvents || oldPlayer.currentActiveEvents || [],
    bossAttempts: newData.bossAttempts ?? oldPlayer.bossAttempts ?? 0,
    bossLastResetTimestamp: newData.bossLastResetTimestamp ?? oldPlayer.bossLastResetTimestamp ?? 0,
  };

  return merged;
};

// Apply rewards to player state
export const applyRewards = (player: UserProgress, rewards: {
  coins?: number;
  gems?: number;
  xp?: number;
  stars?: number;
  levelCompleted?: number;
  inventory?: Partial<Record<PowerUpType, number>>;
}): UserProgress => {
  // Use the new currency system for coins and gems
  let updated = addCurrency(player, {
    coins: rewards.coins,
    gems: rewards.gems
  });
  
  // Handle other rewards
  updated = {
    ...updated,
    xp: Number(updated.xp || 0) + Number(rewards.xp || 0),
    // For stars, take the maximum between current and new stars
    stars: rewards.stars !== undefined 
      ? Math.max(Number(updated.stars || 0), Number(rewards.stars))
      : updated.stars,
    // Handle inventory rewards
    inventory: {
      ...updated.inventory,
      ...Object.entries(rewards.inventory || {}).reduce((acc, [key, value]) => {
        const powerUp = key as PowerUpType;
        acc[powerUp] = (updated.inventory[powerUp] || 0) + (value || 0);
        return acc;
      }, {} as Record<PowerUpType, number>)
    },
    // Handle level completion
    ...(rewards.levelCompleted && !updated.completedLevels.includes(rewards.levelCompleted) ? {
      completedLevels: [...updated.completedLevels, rewards.levelCompleted],
      maxMapLevel: Math.max(updated.maxMapLevel || 1, rewards.levelCompleted + 1)
    } : {})
  };

  return updated;
};

// Save player with proper error handling
export const savePlayerState = async (player: UserProgress): Promise<UserProgress> => {
  try {
    if (!player) {
      console.error('Cannot save null or undefined player');
      throw new Error('Invalid player data');
    }

    // Ensure we have all required fields with defaults
    const playerWithDefaults = mergePlayerState(DEFAULT_USER, player);
    
    // Save to database
    await savePlayer(playerWithDefaults);
    
    // Return the saved player data
    return playerWithDefaults;
  } catch (error) {
    console.error('Failed to save player state:', error);
    // Return the original player data on error to prevent data loss
    return player;
  }
};

// Load player with proper defaults
export const loadPlayer = async (userId: string): Promise<UserProgress> => {
  try {
    if (!userId) {
      console.error('Cannot load player: missing user ID');
      return { ...DEFAULT_USER };
    }

    // Load from database
    const player = await loadPlayerFromDb(userId);
    
    // If no player found or error loading, return default
    if (!player) {
      console.log('No player found, returning default');
      return { ...DEFAULT_USER };
    }

    // Merge with defaults to ensure all fields exist
    return mergePlayerState(DEFAULT_USER, player);
  } catch (error) {
    console.error('Failed to load player:', error);
    // Return default player on error to prevent crashes
    return { ...DEFAULT_USER };
  }
};

// Helper to update player state in React state
export const updatePlayer = (
  setUser: React.Dispatch<React.SetStateAction<UserProgress>>,
  updates: Partial<UserProgress>
) => {
  setUser(prev => {
    const updated = mergePlayerState(prev, updates);
    // Auto-save to database
    savePlayerState(updated).catch(console.error);
    return updated;
  });
};

// Helper to apply rewards and update state
export const applyAndSaveRewards = async (
  setUser: React.Dispatch<React.SetStateAction<UserProgress>>,
  rewards: {
    coins?: number;
    gems?: number;
    xp?: number;
    stars?: number;
    levelCompleted?: number;
    inventory?: Partial<Record<PowerUpType, number>>;
  }
) => {
  setUser(prev => {
    const updated = applyRewards(prev, rewards);
    // Save to database
    savePlayerState(updated).catch(console.error);
    return updated;
  });
};
