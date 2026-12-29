import { useCallback, useState } from "react";
import { getBrowserStorage, type StorageLike } from "./stats/storage";

export const SETTINGS_STORAGE_KEY = "bell-blitz:settings:v1";
export const DEFAULT_VOLUME = 1;

export type Settings = {
    /** Sound volume from 0 (silent) to 1 (full). */
    volume: number;
};

export const clampVolume = (value: unknown): number => {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return DEFAULT_VOLUME;
    }
    return Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;
};

export const loadSettings = (
    storage: StorageLike | null = getBrowserStorage(),
): Settings => {
    if (!storage) return { volume: DEFAULT_VOLUME };
    try {
        const raw = storage.getItem(SETTINGS_STORAGE_KEY);
        if (!raw) return { volume: DEFAULT_VOLUME };
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") {
            return { volume: DEFAULT_VOLUME };
        }
        return {
            volume: clampVolume((parsed as Record<string, unknown>).volume),
        };
    } catch {
        return { volume: DEFAULT_VOLUME };
    }
};

export const saveSettings = (
    settings: Settings,
    storage: StorageLike | null = getBrowserStorage(),
): void => {
    if (!storage) return;
    try {
        storage.setItem(
            SETTINGS_STORAGE_KEY,
            JSON.stringify({ volume: clampVolume(settings.volume) }),
        );
    } catch {
        // Ignore storage failures (private browsing, quota exceeded, etc.).
    }
};

export const useVolume = (): [number, (value: number) => void] => {
    const [volume, setVolume] = useState(() => loadSettings().volume);
    const updateVolume = useCallback((value: number) => {
        const next = clampVolume(value);
        setVolume(next);
        saveSettings({ volume: next });
    }, []);
    return [volume, updateVolume];
};
