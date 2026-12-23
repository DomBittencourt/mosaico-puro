import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style as StatusBarStyle } from '@capacitor/status-bar';
import type { SaveStateV8 } from '../core/types';
import { createDefaultSaveState, migrateSaveData, SAVE_KEY_V7, SAVE_KEY_V8 } from './saveMigration';

interface YTGameSDK {
  game?: {
    firstFrameReady?: () => void;
    gameReady?: () => void;
    loadData?: () => Promise<string | null>;
    saveData?: (payload: string) => void;
  };
  system?: {
    isAudioEnabled?: () => boolean;
    onAudioEnabledChange?: (cb: (enabled: boolean) => void) => void;
    onPause?: (cb: () => void) => void;
    onResume?: (cb: () => void) => void;
  };
  engagement?: {
    sendScore?: (score: { value: number }) => void;
  };
}

declare global {
  interface Window {
    ytgame?: YTGameSDK | null;
  }
}

class PlatformBridge {
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private firstSent = false;
  private readySent = false;
  public hapticsEnabled = true;

  get hasYT(): boolean {
    return typeof window !== 'undefined' && typeof window.ytgame !== 'undefined' && window.ytgame !== null;
  }

  get isNativeMobile(): boolean {
    try {
      return Capacitor.isNativePlatform();
    } catch {
      return false;
    }
  }

  async initNativeShell(onBackPress: () => boolean): Promise<void> {
    if (!this.isNativeMobile) return;
    try {
      await StatusBar.setOverlaysWebView({ overlay: true });
      await StatusBar.setStyle({ style: StatusBarStyle.Light });
    } catch {
      // Safe fallback when plugin isn't bound on a platform
    }

    try {
      await CapApp.addListener('backButton', ({ canGoBack }) => {
        const handled = onBackPress();
        if (!handled && !canGoBack) {
          CapApp.exitApp().catch(() => {});
        }
      });
    } catch {
      // Ignore if unavailable
    }
  }

  firstFrameReady(): void {
    if (this.firstSent) return;
    this.firstSent = true;
    try {
      if (this.hasYT && window.ytgame?.game?.firstFrameReady) {
        window.ytgame.game.firstFrameReady();
      }
    } catch {
      // Ignore SDK errors
    }
  }

  gameReady(): void {
    if (this.readySent) return;
    this.readySent = true;
    try {
      if (this.hasYT && window.ytgame?.game?.gameReady) {
        window.ytgame.game.gameReady();
      }
    } catch {
      // Ignore SDK errors
    }
    if (this.isNativeMobile) {
      SplashScreen.hide({ fadeOutDuration: 240 }).catch(() => {});
    }
  }

  isAudioEnabled(): boolean {
    try {
      if (this.hasYT && window.ytgame?.system?.isAudioEnabled) {
        return Boolean(window.ytgame.system.isAudioEnabled());
      }
    } catch {
      // Fallback
    }
    return true;
  }

  onAudioChange(cb: (enabled: boolean) => void): void {
    try {
      if (this.hasYT && window.ytgame?.system?.onAudioEnabledChange) {
        window.ytgame.system.onAudioEnabledChange((v) => cb(Boolean(v)));
      }
    } catch {
      // Fallback
    }
  }

  onLifecycle(onPause: () => void, onResume: () => void): void {
    try {
      if (this.hasYT && window.ytgame?.system?.onPause) window.ytgame.system.onPause(onPause);
      if (this.hasYT && window.ytgame?.system?.onResume) window.ytgame.system.onResume(onResume);
    } catch {
      // Fallback
    }

    if (this.isNativeMobile) {
      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) onResume();
        else onPause();
      }).catch(() => {});
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) onPause();
        else onResume();
      });
    }
  }

  async loadData(maxClassicLevels: number): Promise<SaveStateV8> {
    // 1. Native Capacitor Preferences (resilient against iOS WebView eviction)
    if (this.isNativeMobile) {
      try {
        const v8Pref = await Preferences.get({ key: SAVE_KEY_V8 });
        if (v8Pref.value) return migrateSaveData(JSON.parse(v8Pref.value), maxClassicLevels);
        const v7Pref = await Preferences.get({ key: SAVE_KEY_V7 });
        if (v7Pref.value) return migrateSaveData(JSON.parse(v7Pref.value), maxClassicLevels);
      } catch {
        // Fallback to YT / localStorage
      }
    }

    // 2. YouTube Playables Cloud Save
    try {
      if (this.hasYT && window.ytgame?.game?.loadData) {
        const raw = await window.ytgame.game.loadData();
        if (raw) return migrateSaveData(JSON.parse(raw), maxClassicLevels);
      }
    } catch {
      // Fallback to localStorage
    }

    // 3. Browser localStorage (v8 first, then legacy v7 migration)
    try {
      const rawV8 = window.localStorage.getItem(SAVE_KEY_V8);
      if (rawV8) return migrateSaveData(JSON.parse(rawV8), maxClassicLevels);
      const rawV7 = window.localStorage.getItem(SAVE_KEY_V7);
      if (rawV7) {
        const migrated = migrateSaveData(JSON.parse(rawV7), maxClassicLevels);
        window.localStorage.setItem(SAVE_KEY_V8, JSON.stringify(migrated));
        return migrated;
      }
    } catch {
      // Private mode or blocked storage
    }

    return createDefaultSaveState();
  }

  saveData(state: SaveStateV8, immediate = false): void {
    const persistNow = () => {
      const payload = JSON.stringify(state);
      if (this.isNativeMobile) {
        Preferences.set({ key: SAVE_KEY_V8, value: payload }).catch(() => {});
      }
      try {
        if (this.hasYT && window.ytgame?.game?.saveData) {
          window.ytgame.game.saveData(payload);
        }
      } catch {
        // Ignore
      }
      try {
        window.localStorage.setItem(SAVE_KEY_V8, payload);
        // Mirror v7 key for complete backward safety
        window.localStorage.setItem(SAVE_KEY_V7, payload);
      } catch {
        // Ignore
      }
    };

    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }

    if (immediate) {
      persistNow();
    } else {
      this.saveTimer = setTimeout(persistNow, 320);
    }
  }

  sendScore(val: number): void {
    try {
      if (this.hasYT && window.ytgame?.engagement?.sendScore) {
        window.ytgame.engagement.sendScore({ value: Math.floor(val) });
      }
    } catch {
      // Ignore
    }
  }

  hapticTap(kind: 'light' | 'medium' | 'success' | 'warning' | 'finale'): void {
    if (!this.hapticsEnabled) return;
    if (this.isNativeMobile) {
      if (kind === 'light') Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
      else if (kind === 'medium') Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
      else if (kind === 'warning') Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
      else if (kind === 'success' || kind === 'finale') {
        Haptics.notification({ type: NotificationType.Success }).catch(() => {});
      }
      return;
    }
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        if (kind === 'light') navigator.vibrate(8);
        else if (kind === 'medium') navigator.vibrate(14);
        else if (kind === 'warning') navigator.vibrate([16, 28, 16]);
        else if (kind === 'success') navigator.vibrate([12, 24, 20]);
        else if (kind === 'finale') navigator.vibrate([18, 30, 22, 35, 45]);
      }
    } catch {
      // Ignore unsupported browsers (iOS Safari Web)
    }
  }
}

export const Bridge = new PlatformBridge();
