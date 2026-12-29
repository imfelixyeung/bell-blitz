import { describe, expect, test } from "bun:test";
import {
    DEFAULT_VOLUME,
    SETTINGS_STORAGE_KEY,
    clampVolume,
    loadSettings,
    saveSettings,
    type Settings,
} from "./settings";
import type { StorageLike } from "./stats/storage";

class MemoryStorage implements StorageLike {
    map = new Map<string, string>();
    failWrites = false;

    getItem(key: string): string | null {
        return this.map.get(key) ?? null;
    }

    setItem(key: string, value: string): void {
        if (this.failWrites) throw new Error("QuotaExceededError");
        this.map.set(key, value);
    }
}

describe("settings", () => {
    test("clampVolume bounds, rounds, and handles invalid values", () => {
        expect(clampVolume(0)).toBe(0);
        expect(clampVolume(1)).toBe(1);
        expect(clampVolume(0.456)).toBe(0.46);
        expect(clampVolume(-0.3)).toBe(0);
        expect(clampVolume(2)).toBe(1);
        expect(clampVolume(Number.NaN)).toBe(DEFAULT_VOLUME);
        expect(clampVolume(Number.POSITIVE_INFINITY)).toBe(DEFAULT_VOLUME);
        expect(clampVolume("0.5")).toBe(DEFAULT_VOLUME);
        expect(clampVolume(null)).toBe(DEFAULT_VOLUME);
    });

    test("defaults to full volume when storage is empty or unavailable", () => {
        const storage = new MemoryStorage();
        expect(loadSettings(storage)).toEqual({ volume: DEFAULT_VOLUME });
        expect(loadSettings(null)).toEqual({ volume: DEFAULT_VOLUME });
    });

    test("roundtrips saved volume", () => {
        const storage = new MemoryStorage();
        saveSettings({ volume: 0.35 }, storage);
        expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBe(
            JSON.stringify({ volume: 0.35 }),
        );
        expect(loadSettings(storage)).toEqual({ volume: 0.35 });
    });

    test("falls back to default for malformed settings", () => {
        const storage = new MemoryStorage();
        storage.map.set(SETTINGS_STORAGE_KEY, "not json");
        expect(loadSettings(storage)).toEqual({ volume: DEFAULT_VOLUME });

        storage.map.set(SETTINGS_STORAGE_KEY, JSON.stringify({ volume: -5 }));
        expect(loadSettings(storage)).toEqual({ volume: 0 });

        storage.map.set(SETTINGS_STORAGE_KEY, JSON.stringify({}));
        expect(loadSettings(storage)).toEqual({ volume: DEFAULT_VOLUME });

        storage.map.set(SETTINGS_STORAGE_KEY, "null");
        expect(loadSettings(storage)).toEqual({ volume: DEFAULT_VOLUME });
    });

    test("ignores storage write errors", () => {
        const storage = new MemoryStorage();
        storage.failWrites = true;
        const settings: Settings = { volume: 0.5 };
        expect(() => saveSettings(settings, storage)).not.toThrow();
    });
});
