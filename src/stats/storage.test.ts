import { describe, expect, test } from "bun:test";
import { computeSummary } from "./compute";
import {
    MAX_EVENTS_PER_SESSION_STORED,
    MAX_SESSIONS_WITH_EVENTS,
    MAX_STORED_SESSIONS,
    STORAGE_KEY,
    archiveSession,
    buildExportPayload,
    createEmptyStoredStats,
    loadStoredStats,
    persistActiveSession,
    pruneRawEvents,
    recoverInitialStoredStats,
    sanitizeStoredStats,
    saveStoredStats,
    type StorageLike,
} from "./storage";
import type { CardEvent, StoredStats } from "./types";
import { fiveBoardApple, makeEvent, nonFiveBoard } from "./test-fixtures";

class MemoryStorage implements StorageLike {
    map = new Map<string, string>();
    failAboveBytes: number | null = null;

    getItem(key: string): string | null {
        return this.map.get(key) ?? null;
    }

    setItem(key: string, value: string): void {
        if (this.failAboveBytes !== null) {
            const bytes = new TextEncoder().encode(value).length;
            if (bytes > this.failAboveBytes) {
                const err = new Error("QuotaExceededError");
                err.name = "QuotaExceededError";
                throw err;
            }
        }
        this.map.set(key, value);
    }

    removeItem(key: string): void {
        this.map.delete(key);
    }
}

const makeEvents = (count: number, seed = 1): CardEvent[] =>
    Array.from({ length: count }, (_, i) => {
        const isOpp = i % 2 === 0;
        return makeEvent({
            visibleCards: isOpp ? fiveBoardApple() : nonFiveBoard(3),
            userPressed: isOpp ? true : i % 6 === 1,
            reactionTime: 250 + ((i * 13 + seed * 7) % 300),
            timestamp: 1_700_000_000_000 + seed * 10_000_000 + i * 5000,
            id: `seed${seed}-evt${i}`,
        });
    });

const buildSessionPayload = (
    id: string,
    startedAt: number,
    count = 20,
    seed = 1,
) => ({
    id,
    startedAt,
    events: makeEvents(count, seed),
});

describe("storage roundtrip & archiveSession", () => {
    test("save then load roundtrips completed sessions and event logs", () => {
        const storage = new MemoryStorage();
        let data = createEmptyStoredStats();
        expect(loadStoredStats(storage)).toEqual(data);

        const a = archiveSession(
            data,
            buildSessionPayload("a", 1_700_000_000_000, 20, 1),
        );
        data = a.data;
        const b = archiveSession(
            data,
            buildSessionPayload("b", 1_700_000_100_000, 30, 2),
        );
        data = b.data;

        expect(a.record?.number).toBe(1);
        expect(b.record?.number).toBe(2);
        expect(data.nextSessionNumber).toBe(3);

        expect(saveStoredStats(data, storage)).toBe(true);
        const loaded = loadStoredStats(storage);
        expect(loaded.sessions.map((s) => s.id)).toEqual(["a", "b"]);
        expect(loaded.sessions[0]?.number).toBe(1);
        expect(loaded.sessions[1]?.number).toBe(2);
        expect(loaded.nextSessionNumber).toBe(3);
        expect(loaded.sessions[0]?.events).toHaveLength(20);
        expect(loaded.sessions[1]?.summary).toEqual(
            computeSummary(loaded.sessions[1]!.events!),
        );
    });

    test("empty archive returns null record and clears matching activeSession only", () => {
        const base = createEmptyStoredStats();
        const withActive: StoredStats = {
            ...base,
            activeSession: { id: "same", startedAt: 100, events: [] },
        };
        const res = archiveSession(withActive, {
            id: "same",
            startedAt: 100,
            events: [],
        });
        expect(res.record).toBeNull();
        expect(res.data.sessions).toHaveLength(0);
        expect(res.data.nextSessionNumber).toBe(1);
        expect(res.data.activeSession).toBeNull();

        const otherActive: StoredStats = {
            ...base,
            activeSession: {
                id: "other",
                startedAt: 100,
                events: makeEvents(2, 9),
            },
        };
        const res2 = archiveSession(otherActive, {
            id: "different",
            startedAt: 200,
            events: [],
        });
        expect(res2.record).toBeNull();
        expect(res2.data.activeSession?.id).toBe("other");
    });

    test("archiveSession is idempotent by id (upsert keeps original number)", () => {
        let data = createEmptyStoredStats();
        const first = archiveSession(
            data,
            buildSessionPayload("dup", 1_000, 10, 1),
            5_000,
        );
        data = {
            ...first.data,
            activeSession: {
                id: "dup",
                startedAt: 1_000,
                events: makeEvents(12, 1),
            },
        };
        // Simulate recovery re-archiving same session id.
        const second = archiveSession(data, data.activeSession!, 9_000);
        expect(second.data.sessions).toHaveLength(1);
        expect(second.data.sessions[0]?.id).toBe("dup");
        expect(second.data.sessions[0]?.number).toBe(1);
        expect(second.data.sessions[0]?.endedAt).toBe(9_000);
        expect(second.data.nextSessionNumber).toBe(2);
        expect(second.data.activeSession).toBeNull();
    });

    test("null storage never throws and reports failure", () => {
        expect(loadStoredStats(null)).toEqual(createEmptyStoredStats());
        expect(saveStoredStats(createEmptyStoredStats(), null)).toBe(false);
        expect(() =>
            persistActiveSession(
                { id: "x", startedAt: 1, events: makeEvents(2, 1) },
                null,
            ),
        ).not.toThrow();
    });
});

describe("pruneRawEvents & quotas", () => {
    test("retains summaries for up to 500 sessions and raw events only on newest 25", () => {
        const base = createEmptyStoredStats();
        const many = Array.from({ length: 510 }, (_, i) => {
            const evts = makeEvents(4, i + 1);
            return {
                id: `s${i}`,
                number: i + 1,
                startedAt: 1_000_000 + i * 100_000,
                endedAt: 1_000_000 + i * 100_000 + 10_000,
                summary: computeSummary(evts),
                events: evts,
            };
        });

        const pruned = pruneRawEvents({ ...base, sessions: many });
        expect(pruned.sessions).toHaveLength(MAX_STORED_SESSIONS);
        // Oldest 10 dropped -> first kept is s10.
        expect(pruned.sessions[0]?.id).toBe("s10");
        expect(pruned.sessions.at(-1)?.id).toBe("s509");

        const withEvents = pruned.sessions.filter(
            (s) => s.events !== undefined,
        );
        expect(withEvents).toHaveLength(MAX_SESSIONS_WITH_EVENTS);
        const expectedIds = new Set(
            pruned.sessions.slice(-MAX_SESSIONS_WITH_EVENTS).map((s) => s.id),
        );
        for (const s of pruned.sessions) {
            if (expectedIds.has(s.id)) {
                expect(s.events).toBeDefined();
            } else {
                expect(s.events).toBeUndefined();
            }
            // Summary preserved even after raw events are pruned.
            expect(s.summary.totalCards).toBe(4);
        }
    });

    test("caps stored events per session at MAX_EVENTS_PER_SESSION_STORED", () => {
        const base = createEmptyStoredStats();
        const hugeEvents = makeEvents(MAX_EVENTS_PER_SESSION_STORED + 50, 3);
        const data: StoredStats = {
            ...base,
            sessions: [
                {
                    id: "huge",
                    number: 1,
                    startedAt: 1,
                    endedAt: 2,
                    summary: computeSummary(hugeEvents),
                    events: hugeEvents,
                },
            ],
        };
        const pruned = pruneRawEvents(data);
        expect(pruned.sessions[0]?.events).toHaveLength(
            MAX_EVENTS_PER_SESSION_STORED,
        );
        // Non-mutating on input.
        expect(data.sessions[0]?.events).toHaveLength(
            MAX_EVENTS_PER_SESSION_STORED + 50,
        );
    });

    test("saveStoredStats falls back to smaller payloads on quota errors", () => {
        const storage = new MemoryStorage();
        const base = createEmptyStoredStats();
        const sessions = Array.from({ length: 30 }, (_, i) => {
            const evts = makeEvents(200, i + 1);
            return {
                id: `q${i}`,
                number: i + 1,
                startedAt: 10_000 + i * 50_000,
                endedAt: 10_000 + i * 50_000 + 40_000,
                summary: computeSummary(evts),
                events: evts,
            };
        });
        const data: StoredStats = {
            ...base,
            nextSessionNumber: 31,
            activeSession: {
                id: "active-quota",
                startedAt: 999_999,
                events: makeEvents(1000, 777),
            },
            sessions,
        };

        // Choose a quota between candidate 1 (10 sessions with raw events)
        // and candidate 2 (0 sessions with raw events, activeSession intact)
        // so we verify that the quota fallback drops raw session events before
        // dropping summaries or live active-session progress.
        const sizeOf = (value: unknown) =>
            new TextEncoder().encode(JSON.stringify(value)).length;
        const candidate1Bytes = sizeOf(
            pruneRawEvents(data, 10, MAX_STORED_SESSIONS),
        );
        const candidate2 = pruneRawEvents(data, 0, MAX_STORED_SESSIONS);
        const candidate2Bytes = sizeOf(candidate2);
        expect(candidate2Bytes).toBeLessThan(candidate1Bytes);
        storage.failAboveBytes = Math.floor(
            (candidate1Bytes + candidate2Bytes) / 2,
        );

        expect(saveStoredStats(data, storage)).toBe(true);
        const reloaded = loadStoredStats(storage);
        expect(reloaded.sessions).toHaveLength(30);
        expect(reloaded.sessions.every((s) => s.events === undefined)).toBe(
            true,
        );
        expect(reloaded.sessions[10]?.summary.totalCards).toBe(200);
        expect(reloaded.activeSession?.events).toHaveLength(1000);

        // Tighter quota where only candidate 3 (also trimming activeSession
        // to its last 500 events) fits: still preserves all 30 summaries.
        const candidate3 = {
            ...candidate2,
            activeSession: data.activeSession
                ? {
                      ...data.activeSession,
                      events: data.activeSession.events.slice(-500),
                  }
                : null,
        };
        const candidate3Bytes = sizeOf(candidate3);
        expect(candidate3Bytes).toBeLessThan(candidate2Bytes);
        storage.failAboveBytes = candidate3Bytes + 50;
        expect(saveStoredStats(data, storage)).toBe(true);
        const reloadedTight = loadStoredStats(storage);
        expect(reloadedTight.sessions).toHaveLength(30);
        expect(reloadedTight.activeSession?.events).toHaveLength(500);

        // Always failing quota -> returns false without throwing.
        storage.failAboveBytes = 0;
        expect(saveStoredStats(data, storage)).toBe(false);
    });
});

describe("recoverInitialStoredStats & sanitization", () => {
    test("archives leftover activeSession once, and repeated recovery is idempotent (StrictMode safe)", () => {
        const storage = new MemoryStorage();
        const first = archiveSession(
            createEmptyStoredStats(),
            buildSessionPayload("done-1", 1_000_000, 20, 1),
        );
        expect(saveStoredStats(first.data, storage)).toBe(true);

        // Simulate mid-session reload with 15 live events.
        const activeEvents = makeEvents(15, 42);
        persistActiveSession(
            { id: "interrupted-1", startedAt: 2_000_000, events: activeEvents },
            storage,
        );
        const preReload = loadStoredStats(storage);
        expect(preReload.activeSession?.id).toBe("interrupted-1");
        expect(preReload.sessions).toHaveLength(1);

        // First mount (and StrictMode second mount reading updated storage).
        const recovered1 = recoverInitialStoredStats(storage);
        const recovered2 = recoverInitialStoredStats(storage);

        for (const r of [recovered1, recovered2]) {
            expect(r.activeSession).toBeNull();
            expect(r.sessions).toHaveLength(2);
            expect(r.sessions.map((s) => s.number)).toEqual([1, 2]);
            expect(r.sessions[1]?.id).toBe("interrupted-1");
            expect(r.sessions[1]?.events).toHaveLength(15);
            expect(r.nextSessionNumber).toBe(3);
        }

        // Even if the exact pre-recovery state were re-processed with the same
        // session id already archived, upsert prevents duplicate sessions.
        const reArchived = archiveSession(recovered1, {
            id: "interrupted-1",
            startedAt: 2_000_000,
            events: activeEvents,
        });
        expect(reArchived.data.sessions).toHaveLength(2);
        expect(reArchived.data.nextSessionNumber).toBe(3);
    });

    test("clears empty leftover activeSession without creating a session", () => {
        const storage = new MemoryStorage();
        persistActiveSession(
            { id: "empty-active", startedAt: 1_000, events: [] },
            storage,
        );
        const recovered = recoverInitialStoredStats(storage);
        expect(recovered.activeSession).toBeNull();
        expect(recovered.sessions).toHaveLength(0);
        expect(recovered.nextSessionNumber).toBe(1);
    });

    test("handles corrupt JSON, wrong version, and malformed sessions safely", () => {
        const storage = new MemoryStorage();
        storage.setItem(STORAGE_KEY, "{definitely-not-json");
        expect(() => loadStoredStats(storage)).not.toThrow();
        expect(loadStoredStats(storage)).toEqual(createEmptyStoredStats());
        expect(recoverInitialStoredStats(storage)).toEqual(
            createEmptyStoredStats(),
        );

        // Wrong schema version -> fresh state.
        storage.setItem(
            STORAGE_KEY,
            JSON.stringify({ version: 99, sessions: [{ id: "x" }] }),
        );
        expect(loadStoredStats(storage)).toEqual(createEmptyStoredStats());

        // Malformed entries filtered; duplicates deduped; nextSessionNumber repaired.
        const validEvents = makeEvents(5, 7);
        const raw = {
            version: 1,
            nextSessionNumber: 1, // stale: should be bumped above max session number
            activeSession: { id: "bad-active", events: "not-an-array" },
            sessions: [
                null,
                { id: 123 },
                { id: "no-summary-and-bad-events", events: "broken" },
                {
                    id: "summary-only",
                    number: 7,
                    startedAt: 500,
                    endedAt: 900,
                    events: "corrupted-events",
                    summary: computeSummary(validEvents),
                },
                {
                    id: "summary-only", // duplicate id -> ignored
                    number: 99,
                    startedAt: 700,
                    summary: computeSummary(validEvents),
                },
            ],
        };
        storage.setItem(STORAGE_KEY, JSON.stringify(raw));
        const sanitized = loadStoredStats(storage);
        expect(sanitized.sessions).toHaveLength(1);
        expect(sanitized.sessions[0]?.id).toBe("summary-only");
        expect(sanitized.sessions[0]?.number).toBe(7);
        expect(sanitized.sessions[0]?.events).toBeUndefined();
        expect(sanitized.activeSession).toBeNull();
        expect(sanitized.nextSessionNumber).toBe(8);

        expect(() => sanitizeStoredStats("string")).not.toThrow();
        expect(sanitizeStoredStats(null)).toEqual(createEmptyStoredStats());
    });

    test("persistActiveSession preserves completed sessions and supports clearing", () => {
        const storage = new MemoryStorage();
        const first = archiveSession(
            createEmptyStoredStats(),
            buildSessionPayload("keep-me", 1_000, 25, 4),
        );
        saveStoredStats(first.data, storage);

        persistActiveSession(
            { id: "live", startedAt: 50_000, events: makeEvents(3, 88) },
            storage,
        );
        let loaded = loadStoredStats(storage);
        expect(loaded.sessions).toHaveLength(1);
        expect(loaded.sessions[0]?.id).toBe("keep-me");
        expect(loaded.activeSession?.id).toBe("live");
        expect(loaded.activeSession?.events).toHaveLength(3);

        persistActiveSession(null, storage);
        loaded = loadStoredStats(storage);
        expect(loaded.activeSession).toBeNull();
        expect(loaded.sessions).toHaveLength(1);
    });

    test("buildExportPayload includes app/version/sessions and live currentSession", () => {
        const base = createEmptyStoredStats();
        const { data } = archiveSession(
            base,
            buildSessionPayload("exp", 1_000, 8, 5),
        );
        const live = {
            id: "live-export",
            events: makeEvents(2, 99),
        };
        const payload = buildExportPayload(data, live);
        expect(payload.app).toBe("bell-blitz");
        expect(payload.version).toBe(1);
        expect(typeof payload.exportedAt).toBe("string");
        expect(payload.sessions).toHaveLength(1);
        expect(payload.currentSession).toEqual(live);

        const emptyPayload = buildExportPayload(data, null);
        expect(emptyPayload.currentSession).toBeNull();
    });
});
