import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { UserProgress, LeaderboardEntry, PowerUpType } from '../types';
import { DEFAULT_USER } from '../App';
import { sanitizeCurrency, addCurrency } from './playerStateManager';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables. Please check your .env file and ensure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set.');
}

export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

export const SUPABASE_URL = supabaseUrl;
export const SUPABASE_ANON_KEY = supabaseAnonKey;

const GUEST_KEY = 'starry_garden_guest_data';
const isConfigured = () => SUPABASE_URL !== 'https://placeholder.supabase.co';

// --- AUTH ---

export const signInWithGoogle = async () => {
  if (!isConfigured()) return;
  // Clear guest session on real login
  localStorage.removeItem(GUEST_KEY);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      queryParams: { access_type: 'offline', prompt: 'consent' },
      redirectTo: window.location.origin
    },
  });

  if (error) {
    console.error('Google sign-in error:', error);
    throw error;
  }
}

export const signInWithIdToken = async (idToken: string) => {
  if (!isConfigured()) return;

  // Clear guest session on real login
  localStorage.removeItem(GUEST_KEY);

  try {
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
    });

    if (error) {
      console.error('ID token sign-in error:', error);
      throw error;
    }

    if (data.session) {
      // Save session persistently
      localStorage.setItem('authSession', JSON.stringify(data.session));
      await supabase.auth.setSession(data.session);
    }

    return data;
  } catch (err) {
    console.error('ID token sign-in failed:', err);
    throw err;
  }
}

export const restoreAuthSession = async () => {
  try {
    const savedSession = localStorage.getItem('authSession');
    if (!savedSession) return null;

    const session = JSON.parse(savedSession);
    await supabase.auth.setSession(session);

    // Verify session is still valid
    const { data: { session: currentSession }, error } = await supabase.auth.getSession();
    if (error || !currentSession) {
      localStorage.removeItem('authSession');
      return null;
    }

    return currentSession;
  } catch (err) {
    console.error('Session restoration failed:', err);
    localStorage.removeItem('authSession');
    return null;
  }
}

export const signInWithGooglePlayGames = async () => {
  if (!isConfigured()) return;

  try {
    // Check if Google Play Games API is available
    if (!window.google || !window.google.accounts || !window.google.accounts.id) {
      console.error('Google Play Games API not available');
      throw new Error('Google Play Games API not available');
    }

    // Initialize Google Sign-In
    window.google.accounts.id.initialize({
      client_id: 'YOUR_GOOGLE_CLIENT_ID', // This should be configured
      callback: async (response) => {
        try {
          await signInWithIdToken(response.credential);
        } catch (error) {
          console.error('Google Play Games sign-in failed:', error);
          throw error;
        }
      }
    });

    // Prompt for sign-in
    window.google.accounts.id.prompt();

  } catch (error) {
    console.error('Google Play Games initialization failed:', error);
    throw error;
  }
}

// For handling Google Play Games credential from external source
export const handleGooglePlayGamesCredential = async (credential: string) => {
  try {
    const result = await signInWithIdToken(credential);
    return result;
  } catch (error) {
    console.error('Google Play Games credential handling failed:', error);
    throw error;
  }
}

// Global handler for Google Play Games callbacks
declare global {
  interface Window {
    handleGooglePlayGamesSignIn?: (credential: string) => Promise<void>;
    google?: any;
  }
}

// Set up global handler
if (typeof window !== 'undefined') {
  window.handleGooglePlayGamesSignIn = async (credential: string) => {
    try {
      await handleGooglePlayGamesCredential(credential);
    } catch (error) {
      console.error('Global Google Play Games sign-in failed:', error);
    }
  };
}

export const signOut = async () => {
  try {
    localStorage.removeItem('authSession');
    localStorage.removeItem(GUEST_KEY);
    return await supabase.auth.signOut();
  } catch (err) {
    console.error('Sign out error:', err);
    // Clear local storage even if sign out fails
    localStorage.removeItem('authSession');
    localStorage.removeItem(GUEST_KEY);
  }
}

// --- GUEST MODE ---

export const loadGuestData = (): UserProgress | null => {
  const raw = localStorage.getItem(GUEST_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    const clean = sanitizePlayer(parsed);

    // Convert back to full UserProgress format
    return {
      ...DEFAULT_USER,
      ...clean,
      // Preserve guest's saved coins and gems over defaults
      coins: clean.coins ?? DEFAULT_USER.coins,
      gems: clean.gems ?? DEFAULT_USER.gems,
      stars: clean.stars ?? DEFAULT_USER.stars,
      completedLevels: clean.completedLevels ?? DEFAULT_USER.completedLevels,
      inventory: {
        [PowerUpType.BOMB]: clean.boosters?.bombs ?? 0,
        [PowerUpType.ELECTRIC]: clean.boosters?.lightning ?? 0,
        [PowerUpType.COLOR_DRAIN]: clean.boosters?.rainbow ?? 0,
        [PowerUpType.SHUFFLE]: 0,
        [PowerUpType.HAMMER]: 0,
      },
      isGuest: true
    } as UserProgress;
  } catch {
    return null;
  }
};

const sanitizePlayer = (p: any) => {
  const currency = sanitizeCurrency(p);

  return {
    id: p?.id ?? null,
    level: Number(p?.level ?? 1),
    xp: Number(p?.xp ?? 0),
    coins: currency.coins,
    gems: currency.gems,
    stars: Number(p?.stars ?? 0),
    levelStars: p?.levelStars ?? {},

    boosters: {
      bombs: Number(p?.boosters?.bombs ?? p?.inventory?.[PowerUpType.BOMB] ?? 0),
      lightning: Number(p?.boosters?.lightning ?? p?.inventory?.[PowerUpType.ELECTRIC] ?? 0),
      rainbow: Number(p?.boosters?.rainbow ?? p?.inventory?.[PowerUpType.COLOR_DRAIN] ?? 0),
    },

    completedLevels: Array.isArray(p?.completedLevels)
      ? p.completedLevels
      : [],
    lastDailyRewardDate: p?.lastDailyRewardDate || '',
    inventory: {
      [PowerUpType.BOMB]: Number(p?.inventory?.[PowerUpType.BOMB] ?? p?.boosters?.bombs ?? 0),
      [PowerUpType.ELECTRIC]: Number(p?.inventory?.[PowerUpType.ELECTRIC] ?? p?.boosters?.lightning ?? 0),
      [PowerUpType.COLOR_DRAIN]: Number(p?.inventory?.[PowerUpType.COLOR_DRAIN] ?? p?.boosters?.rainbow ?? 0),
      [PowerUpType.SHUFFLE]: Number(p?.inventory?.[PowerUpType.SHUFFLE] ?? 0),
      [PowerUpType.HAMMER]: Number(p?.inventory?.[PowerUpType.HAMMER] ?? 0),
    }
  };
};


// --- CORE PLAYER FUNCTIONS ---

export const savePlayer = async (playerState: UserProgress) => {
  const clean = sanitizePlayer(playerState);

  if (playerState.isGuest) {
    localStorage.setItem(GUEST_KEY, JSON.stringify(clean));
    return;
  }

  if (!playerState.user_id || !isConfigured()) return;

  try {
    // Load existing player data first to preserve currency
    const existing = await loadPlayer(playerState.user_id);
    const existingClean = existing ? sanitizePlayer(existing) : null;

    // Merge with existing data to preserve currency
    // CRITICAL: We must NEVER overwrite higher currency values with lower ones unless it's a purchase
    // But here we are saving the *current* state, which might be after a purchase.
    // So we should trust the new state IF it was derived correctly.
    // However, to be extra safe against race conditions or bad state, we can re-fetch.

    // For now, we trust the `clean` state because it should have been derived from the latest state.
    // But we ensure we don't accidentally zero things out if they are missing.

    const merged = {
      ...existingClean, // Start with existing DB data as base
      ...clean,         // Overlay new local data
      // Ensure currency is valid numbers
      coins: Math.max(0, Number(clean.coins ?? existingClean?.coins ?? 0)),
      gems: Math.max(0, Number(clean.gems ?? existingClean?.gems ?? 0)),
      // Merge arrays properly
      completedLevels: [...new Set([...(existingClean?.completedLevels ?? []), ...clean.completedLevels])],
      // Merge levelStars (keep highest star count for each level)
      levelStars: {
        ...(existingClean?.levelStars ?? {}),
        ...clean.levelStars,
        // For each level in both, keep the max
        ...Object.fromEntries(
          [...new Set([
            ...Object.keys(existingClean?.levelStars ?? {}),
            ...Object.keys(clean.levelStars ?? {})
          ])].map(levelId => [
            levelId,
            Math.max(
              Number(existingClean?.levelStars?.[levelId] ?? 0),
              Number(clean.levelStars?.[levelId] ?? 0)
            )
          ])
        )
      },
      // Merge inventory
      inventory: {
        ...existingClean?.inventory,
        ...clean.inventory
      }
    };

    await supabase
      .from('players')
      .update({ data: merged })
      .eq('user_id', playerState.user_id);
  } catch (e) {
    console.error('Save error', e);
  }
};

export const loadPlayer = async (id: string) => {
  if (!isConfigured()) return null;

  try {
    const { data } = await supabase
      .from('players')
      .select('*')
      .eq('user_id', id)
      .single();

    if (!data || !data.data) {
      return null;
    }

    const sanitized = sanitizePlayer(data.data);

    // Ensure currency is never NaN or undefined
    if (isNaN(sanitized.coins) || sanitized.coins < 0) {
      sanitized.coins = 0;
    }
    if (isNaN(sanitized.gems) || sanitized.gems < 0) {
      sanitized.gems = 0;
    }

    return sanitized;
  } catch (e) {
    console.error('Load error', e);
    return null;
  }
};

export const applyLevelRewards = (player: UserProgress, rewards: {
  coins?: number;
  gems?: number;
  stars?: number;
  xp?: number;
  levelCompleted?: number;
}) => {
  let updated = addCurrency(player, {
    coins: rewards.coins,
    gems: rewards.gems
  });

  updated.xp = Number(updated.xp ?? 0) + Number(rewards.xp ?? 0);
  updated.stars = Number(updated.stars ?? 0) + Number(rewards.stars ?? 0);

  if (rewards.levelCompleted) {
    if (!updated.completedLevels.includes(rewards.levelCompleted)) {
      updated.completedLevels.push(rewards.levelCompleted);
    }
  }

  return updated;
};

export const updatePlayerProgress = (player: UserProgress, rewards: {
  coins?: number;
  gems?: number;
  stars?: number;
  xp?: number;
  levelCompleted?: number;
}) => {
  return applyLevelRewards(player, rewards);
};


// --- DATA SYNC ---

export const syncAuthUser = async (authUser: any, defaultUser: UserProgress): Promise<UserProgress> => {
  const userId = authUser.id;
  const email = authUser.email;
  const fullName = authUser.user_metadata?.full_name || email?.split('@')[0] || 'Player';
  const picture = authUser.user_metadata?.avatar_url;

  const fallbackUser: UserProgress = {
    ...defaultUser,
    user_id: userId,
    username: fullName,
    email: email,
    picture: picture,
    isGuest: false
  };

  if (!isConfigured()) return fallbackUser;

  try {
    const { data: existingData } = await supabase
      .from('players')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (existingData) {
      // Update metadata
      await supabase.from('players').update({
        username: fullName,
        email: email,
        picture: picture
      }).eq('user_id', userId);

      const savedData = existingData.data || {};
      const cleanSaved = sanitizePlayer(savedData);

      return {
        ...fallbackUser,
        ...cleanSaved,
        // Convert boosters back to inventory format
        inventory: {
          [PowerUpType.BOMB]: cleanSaved.boosters?.bombs ?? 0,
          [PowerUpType.ELECTRIC]: cleanSaved.boosters?.lightning ?? 0,
          [PowerUpType.COLOR_DRAIN]: cleanSaved.boosters?.rainbow ?? 0,
          [PowerUpType.SHUFFLE]: cleanSaved.inventory?.[PowerUpType.SHUFFLE] ?? 0,
          [PowerUpType.HAMMER]: cleanSaved.inventory?.[PowerUpType.HAMMER] ?? 0,
        },
        level: existingData.level ?? cleanSaved.level,
        xp: existingData.xp ?? cleanSaved.xp,
        // Preserve player's saved coins and gems over defaults
        coins: cleanSaved.coins ?? fallbackUser.coins,
        gems: cleanSaved.gems ?? fallbackUser.gems,
        stars: cleanSaved.stars ?? fallbackUser.stars,
        completedLevels: cleanSaved.completedLevels ?? fallbackUser.completedLevels,
      };
    } else {
      // Insert new
      await supabase.from('players').insert({
        user_id: userId,
        username: fullName,
        email: email,
        picture: picture,
        level: defaultUser.level,
        xp: defaultUser.xp,
        data: sanitizePlayer(defaultUser)
      });
      return fallbackUser;
    }
  } catch (e) {
    console.error('Sync error', e);
    return fallbackUser;
  }
};

// --- DAILY LEADERBOARD FUNCTIONS ---

export const getDailyLeaderboard = async (dateStr: string): Promise<LeaderboardEntry[]> => {
  if (!isConfigured()) return [];
  try {
    const { data } = await supabase
      .from('daily_leaderboard')
      .select('*')
      .eq('date', dateStr)
      .order('score', { ascending: false })
      .limit(100);
    return (data || []) as LeaderboardEntry[];
  } catch {
    return [];
  }
};

export const submitDailyScore = async (userId: string, xpGain: number, username: string, dateStr: string) => {
  if (!isConfigured() || !userId || xpGain <= 0) return;

  try {
    const { error } = await supabase.rpc('increment_daily_score', {
      p_user_id: userId,
      p_username: username,
      p_score_add: xpGain,
      p_date: dateStr
    });
    if (error) console.error('Error incrementing daily score:', error);
  } catch (error) {
    console.error('Error submitting daily score:', error);
  }
};

export const resetDailyScore = async (userId: string, dateStr: string) => {
  if (!isConfigured() || !userId) return;
  try {
    const { error } = await supabase
      .from('daily_leaderboard')
      .update({ score: 0 })
      .eq('user_id', userId)
      .eq('date', dateStr);
      
    if (error) console.error('Error resetting daily score:', error);
  } catch (error) {
    console.error('Error resetting daily score:', error);
  }
};

export const getDailyUserRank = async (userId: string, dateStr: string): Promise<{ rank: number, score: number } | null> => {
  if (!isConfigured() || !userId) return null;

  try {
    // Get user's score for the date
    const { data: userEntry } = await supabase
      .from('daily_leaderboard')
      .select('score')
      .eq('user_id', userId)
      .eq('date', dateStr)
      .single();

    if (!userEntry) return null;

    // Count how many players have a higher score ON THAT DATE
    const { count } = await supabase
      .from('daily_leaderboard')
      .select('*', { count: 'exact', head: true })
      .eq('date', dateStr)
      .gt('score', userEntry.score);

    return {
      rank: (count || 0) + 1,
      score: userEntry.score
    };
  } catch (error) {
    console.error('Error getting daily user rank:', error);
    return null;
  }
};

// Legacy Global Leaderboard (Keep existing functions if needed, or deprecate)
// For now, keeping them but we will primarily use Daily in the UI as requested.
export const getLeaderboard = async (): Promise<LeaderboardEntry[]> => {
  if (!isConfigured()) return [];
  try {
    const { data } = await supabase
      .from('leaderboard')
      .select('*')
      .order('score', { ascending: false })
      .limit(100);
    return (data || []) as LeaderboardEntry[];
  } catch {
    return [];
  }
};

export const saveLeaderboardEntry = async (userId: string, score: number, username: string) => {
  if (!isConfigured() || !userId) return;

  try {
    // Check if user already has an entry
    const { data: existing } = await supabase
      .from('leaderboard')
      .select('score')
      .eq('user_id', userId)
      .single();

    if (existing) {
      // Only update if new score is higher
      if (score > existing.score) {
        await supabase
          .from('leaderboard')
          .update({ score: score, username: username })
          .eq('user_id', userId);
      }
    } else {
      // Insert new entry
      await supabase
        .from('leaderboard')
        .insert({
          user_id: userId,
          username: username,
          score: score
        });
    }
  } catch (error) {
    console.error('Error saving leaderboard entry:', error);
  }
};

export const getUserRank = async (userId: string): Promise<{ rank: number, score: number } | null> => {
  if (!isConfigured() || !userId) return null;

  try {
    // Get user's score first
    const { data: userEntry } = await supabase
      .from('leaderboard')
      .select('score')
      .eq('user_id', userId)
      .single();

    if (!userEntry) return null;

    // Count how many players have a higher score
    const { count } = await supabase
      .from('leaderboard')
      .select('*', { count: 'exact', head: true })
      .gt('score', userEntry.score);

    return {
      rank: (count || 0) + 1,
      score: userEntry.score
    };
  } catch (error) {
    console.error('Error getting user rank:', error);
    return null;
  }
};