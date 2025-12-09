
import { audioManager } from './audioManager';

// --- CrazyGames SDK Type Definitions ---
export interface AdCallbacks {
    adStarted?: () => void;
    adFinished?: () => void;
    adError?: (error: any) => void;
}

export interface CrazyGamesSDK {
    ad: {
        requestAd: (type: 'midgame' | 'rewarded', callbacks?: AdCallbacks) => void;
    };
    game: {
        gameplayStart: () => void;
        gameplayStop: () => void;
    };
    init: () => void;
}

declare global {
    interface Window {
        CrazyGames?: {
            SDK: CrazyGamesSDK;
        };
    }
}

// --- Ad Manager Implementation ---

class AdsManager {
    private isInitialized = false;

    constructor() {
        // Initialize if needed, though script tag usually handles it
        if (window.CrazyGames?.SDK) {
            // SDK might be ready
            this.isInitialized = true;
        } else {
            // Wait for load? Usually we just check before showing
        }
    }

    private getSDK(): CrazyGamesSDK | null {
        const sdk = window.CrazyGames?.SDK;
        if (!sdk) {
            console.warn('CrazyGames SDK not loaded or not found');
            return null;
        }
        return sdk;
    }

    /**
     * Show a Rewarded Video Ad
     * @param onReward Callback function executed ONLY if the ad is finished successfully
     */
    public showRewardedAd(onReward: () => void): Promise<void> {
        return new Promise((resolve, reject) => {
            const sdk = this.getSDK();
            if (!sdk) {
                reject('SDK not loaded');
                return;
            }

            let adHasStarted = false;
            const timeoutId = setTimeout(() => {
                if (!adHasStarted) {
                    console.warn('Rewarded ad request timed out');
                    reject('Ad request timed out');
                }
            }, 3000);

            try {
                sdk.ad.requestAd('rewarded', {
                    adStarted: () => {
                        adHasStarted = true;
                        clearTimeout(timeoutId);
                        console.log('Rewarded Ad Started');
                        this.handleAdStart();
                    },
                    adFinished: () => {
                        clearTimeout(timeoutId);
                        console.log('Rewarded Ad Finished');
                        this.handleAdEnd();
                        onReward();
                        resolve();
                    },
                    adError: (error: any) => {
                        clearTimeout(timeoutId);
                        console.error('Rewarded Ad Error:', error);
                        this.handleAdEnd();
                        reject(error);
                    }
                });
            } catch (err) {
                clearTimeout(timeoutId);
                reject(err);
            }
        });
    }

    /**
     * Show an Interstitial (Midgame) Ad
     * @param onFinished Callback executed when ad closes or errors (game should resume)
     */
    public showInterstitialAd(onFinished?: () => void): Promise<void> {
        return new Promise((resolve) => {
            const sdk = this.getSDK();
            if (!sdk) {
                // If SDK is missing, we just continue the game
                onFinished?.();
                resolve();
                return;
            }

            let adHasStarted = false;
            const timeoutId = setTimeout(() => {
                if (!adHasStarted) {
                    console.warn('Interstitial ad request timed out - resuming game');
                    onFinished?.();
                    resolve();
                }
            }, 3000);

            try {
                sdk.ad.requestAd('midgame', {
                    adStarted: () => {
                        adHasStarted = true;
                        clearTimeout(timeoutId);
                        console.log('Interstitial Ad Started');
                        this.handleAdStart();
                    },
                    adFinished: () => {
                        clearTimeout(timeoutId);
                        console.log('Interstitial Ad Finished');
                        this.handleAdEnd();
                        onFinished?.();
                        resolve();
                    },
                    adError: (error: any) => {
                        clearTimeout(timeoutId);
                        console.error('Interstitial Ad Error:', error);
                        this.handleAdEnd();
                        onFinished?.();
                        resolve();
                    }
                });
            } catch (err) {
                clearTimeout(timeoutId);
                console.error("Ad Request Exception:", err);
                onFinished?.();
                resolve();
            }
        });
    }

    // --- Helper Methods for Game State ---

    private handleAdStart() {
        const sdk = this.getSDK();
        if (sdk) {
            sdk.game.gameplayStop(); // Important for CrazyGames metrics
        }
        audioManager.muteAll(true);
    }

    private handleAdEnd() {
        const sdk = this.getSDK();
        if (sdk) {
            sdk.game.gameplayStart(); // Important for CrazyGames metrics
        }
        audioManager.muteAll(false);
    }
}

export const adsManager = new AdsManager();
