import { computeScoreBreakdown, computeSummary } from "./compute";
import type {
    ActiveSession,
    CardEvent,
    SessionRecord,
    SessionSummary,
    StoredStats,
} from "./types";

export const STORAGE_KEY = "bell-blitz:stats:v1";
export const MAX_STORED_SESSIONS = 500;
export const MAX_SESSIONS_WITH_EVENTS = 25;
export const MAX_EVENTS_PER_SESSION_STORED = 5000;

export interface StorageLike {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem?(key: string): void;
}

export const makeId = (): string => {
    try {
        if (
            typeof globalThis.crypto !== "undefined" &&
            typeof globalThis.crypto.randomUUID === "function"
        ) {
            return globalThis.crypto.randomUUID();
        }
    } catch {
        // Fall through to random fallback.
    }
    return `${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 10)}-${Math.random().toString(36).slice(2, 8)}`;
};

export const getBrowserStorage = (): StorageLike | null => {
    try {
        if (typeof window === "undefined" || !window.localStorage) {
            return null;
        }
        return window.localStorage;
    } catch {
        return null;
    }
};

export const createEmptyStoredStats = (): StoredStats => ({
    version: 1,
    nextSessionNumber: 1,
    activeSession: null,
    sessions: [],
});

const sortSessions = (sessions: SessionRecord[]) =>
    [...sessions].sort(
        (a, b) => a.startedAt - b.startedAt || a.number - b.number,
    );

const isCardLike = (value: unknown): boolean => {
    if (!value || typeof value !== "object") return false;
    const card = value as Record<string, unknown>;
    return typeof card.fruit === "string" && typeof card.count === "number";
};

const isValidEvent = (value: unknown): value is CardEvent => {
    if (!value || typeof value !== "object") return false;
    const e = value as Record<string, unknown>;
    return (
        typeof e.id === "string" &&
        typeof e.timestamp === "number" &&
        Array.isArray(e.visibleCards) &&
        e.visibleCards.every(isCardLike) &&
        typeof e.validOpportunity === "boolean" &&
        Array.isArray(e.triggerFruits) &&
        typeof e.userPressed === "boolean" &&
        typeof e.reactionTime === "number" &&
        typeof e.correct === "boolean"
    );
};

const isValidSummary = (value: unknown): value is SessionSummary => {
    if (!value || typeof value !== "object") return false;
    const s = value as Record<string, unknown>;
    return (
        typeof s.totalCards === "number" &&
        typeof s.hitRate === "number" &&
        typeof s.falseAlarmRate === "number" &&
        typeof s.overallAccuracy === "number" &&
        typeof s.score === "number" &&
        Array.isArray(s.histogram) &&
        s.histogram.length === 5
    );
};

const normalizeSummary = (summary: SessionSummary): SessionSummary => ({
    ...summary,
    score: computeScoreBreakdown(summary).total,
});

const sanitizeSession = (value: unknown): SessionRecord | null => {
    if (!value || typeof value !== "object") return null;
    const raw = value as Record<string, unknown>;
    if (typeof raw.id !== "string") return null;
    const startedAt =
        typeof raw.startedAt === "number" ? raw.startedAt : Date.now();
    const number =
        typeof raw.number === "number" && raw.number > 0 ? raw.number : 0;
    const events =
        Array.isArray(raw.events) && raw.events.every(isValidEvent)
            ? raw.events
            : undefined;

    if (events && events.length > 0) {
        return {
            id: raw.id,
            number,
            startedAt,
            endedAt:
                typeof raw.endedAt === "number"
                    ? raw.endedAt
                    : events[events.length - 1]!.timestamp +
                      events[events.length - 1]!.reactionTime,
            summary: computeSummary(events),
            events,
        };
    }

    if (!isValidSummary(raw.summary)) return null;
    return {
        id: raw.id,
        number,
        startedAt,
        endedAt: typeof raw.endedAt === "number" ? raw.endedAt : startedAt,
        summary: normalizeSummary(raw.summary),
        ...(events ? { events } : {}),
    };
};

export const sanitizeStoredStats = (raw: unknown): StoredStats => {
    if (!raw || typeof raw !== "object") return createEmptyStoredStats();
    const data = raw as Record<string, unknown>;
    if (data.version !== 1 || !Array.isArray(data.sessions)) {
        return createEmptyStoredStats();
    }

    const byId = new Map<string, SessionRecord>();
    for (const item of data.sessions) {
        const session = sanitizeSession(item);
        if (!session) continue;
        if (byId.has(session.id)) continue;
        byId.set(session.id, session);
    }
    const sessions = sortSessions([...byId.values()]);

    let activeSession: ActiveSession | null = null;
    if (data.activeSession && typeof data.activeSession === "object") {
        const rawActive = data.activeSession as Record<string, unknown>;
        if (
            typeof rawActive.id === "string" &&
            Array.isArray(rawActive.events) &&
            rawActive.events.every(isValidEvent)
        ) {
            activeSession = {
                id: rawActive.id,
                startedAt:
                    typeof rawActive.startedAt === "number"
                        ? rawActive.startedAt
                        : (rawActive.events[0]?.timestamp ?? Date.now()),
                events: rawActive.events,
            };
        }
    }

    const maxNumber = sessions.reduce(
        (max, session) => Math.max(max, session.number),
        0,
    );
    const rawNext =
        typeof data.nextSessionNumber === "number" &&
        Number.isFinite(data.nextSessionNumber)
            ? Math.floor(data.nextSessionNumber)
            : 1;
    const nextSessionNumber = Math.max(rawNext, maxNumber + 1, 1);

    return pruneRawEvents({
        version: 1,
        nextSessionNumber,
        activeSession,
        sessions: sessions.map((session) => ({
            ...session,
            number:
                session.number > 0
                    ? session.number
                    : sessions.indexOf(session) + 1,
        })),
    });
};

export const pruneRawEvents = (
    data: StoredStats,
    keepWithEvents: number = MAX_SESSIONS_WITH_EVENTS,
    keepSessions: number = MAX_STORED_SESSIONS,
): StoredStats => {
    const sorted = sortSessions(data.sessions);
    const trimmed =
        sorted.length > keepSessions
            ? sorted.slice(sorted.length - keepSessions)
            : sorted;
    const keepIds = new Set(
        trimmed
            .slice(Math.max(0, trimmed.length - keepWithEvents))
            .map((s) => s.id),
    );

    const sessions = trimmed.map((session) => {
        const { events, ...rest } = session;
        if (events && keepIds.has(session.id)) {
            return {
                ...rest,
                events: events.slice(0, MAX_EVENTS_PER_SESSION_STORED),
            };
        }
        return rest;
    });

    return { ...data, sessions };
};

export const loadStoredStats = (
    storage: StorageLike | null = getBrowserStorage(),
): StoredStats => {
    if (!storage) return createEmptyStoredStats();
    try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw) return createEmptyStoredStats();
        return sanitizeStoredStats(JSON.parse(raw));
    } catch {
        return createEmptyStoredStats();
    }
};

export const saveStoredStats = (
    data: StoredStats,
    storage: StorageLike | null = getBrowserStorage(),
): boolean => {
    if (!storage) return false;
    const candidates = [
        data,
        pruneRawEvents(data, 10, MAX_STORED_SESSIONS),
        pruneRawEvents(data, 0, MAX_STORED_SESSIONS),
        {
            ...pruneRawEvents(data, 0, MAX_STORED_SESSIONS),
            activeSession: data.activeSession
                ? {
                      ...data.activeSession,
                      events: data.activeSession.events.slice(-500),
                  }
                : null,
        },
    ];

    for (const candidate of candidates) {
        try {
            storage.setItem(STORAGE_KEY, JSON.stringify(candidate));
            return true;
        } catch {
            // Try a smaller payload (drop raw event logs before summaries).
        }
    }
    return false;
};

export const archiveSession = (
    data: StoredStats,
    session: { id: string; startedAt: number; events: CardEvent[] },
    endedAt?: number,
): { data: StoredStats; record: SessionRecord | null } => {
    if (session.events.length === 0) {
        return {
            data: {
                ...data,
                activeSession:
                    data.activeSession?.id === session.id
                        ? null
                        : data.activeSession,
            },
            record: null,
        };
    }

    const existing = data.sessions.find((s) => s.id === session.id);
    const number = existing ? existing.number : data.nextSessionNumber;
    const lastEvent = session.events[session.events.length - 1]!;
    const ended =
        endedAt ??
        Math.max(
            lastEvent.timestamp + lastEvent.reactionTime,
            session.startedAt,
        );

    const record: SessionRecord = {
        id: session.id,
        number,
        startedAt: session.startedAt,
        endedAt: ended,
        summary: computeSummary(session.events),
        events: session.events,
    };

    const nextSessions = sortSessions([
        ...data.sessions.filter((s) => s.id !== session.id),
        record,
    ]);
    const nextNumber = existing
        ? data.nextSessionNumber
        : data.nextSessionNumber + 1;
    const nextActive =
        data.activeSession?.id === session.id ? null : data.activeSession;

    const nextData = pruneRawEvents({
        ...data,
        nextSessionNumber: nextNumber,
        activeSession: nextActive,
        sessions: nextSessions,
    });

    return {
        data: nextData,
        record: nextData.sessions.find((s) => s.id === session.id) ?? record,
    };
};

/**
 * Load persisted stats and archive any unfinished session left over from a
 * previous page load (e.g. after closing or refreshing the browser mid-session).
 * Safe to call multiple times: archiving upserts by session id.
 */
export const recoverInitialStoredStats = (
    storage: StorageLike | null = getBrowserStorage(),
): StoredStats => {
    const loaded = loadStoredStats(storage);
    if (loaded.activeSession && loaded.activeSession.events.length > 0) {
        const { data } = archiveSession(loaded, loaded.activeSession);
        saveStoredStats(data, storage);
        return data;
    }
    if (loaded.activeSession) {
        const cleaned = { ...loaded, activeSession: null };
        saveStoredStats(cleaned, storage);
        return cleaned;
    }
    return loaded;
};

export const persistActiveSession = (
    activeSession: ActiveSession | null,
    storage: StorageLike | null = getBrowserStorage(),
): void => {
    const current = loadStoredStats(storage);
    const next: StoredStats = {
        ...current,
        activeSession,
    };
    saveStoredStats(next, storage);
};

export const buildExportPayload = (
    data: StoredStats,
    currentSession: { id: string; events: CardEvent[] } | null,
) => ({
    app: "bell-blitz",
    version: 1,
    exportedAt: new Date().toISOString(),
    currentSession,
    sessions: data.sessions,
});

export const downloadJson = (filename: string, payload: unknown) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};
