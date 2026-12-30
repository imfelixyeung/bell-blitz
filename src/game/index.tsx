import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";
import {
    STORAGE_KEY,
    archiveSession,
    computeTriggerFruits,
    loadStoredStats,
    makeId,
    persistActiveSession,
    recoverInitialStoredStats,
    saveStoredStats,
    type CardEvent,
    type SessionRecord,
    type StatsTab,
    type StoredStats,
} from "@/stats";
import { makeDeck, type Card, type Fruit } from "./deck";
import { Pile } from "./pile";

const PLAYER_COUNT = 6;

export type RoundResult = {
    correct: boolean | null;
    time: { start: number | null; end: number | null };
};

export type HistoryEntry = CardEvent;

export type Player = {
    pile: Pile;
};

export type GameContextValue = {
    step: () => void;
    bellYes: () => void;
    bellNo: () => void;
    resetHistory: () => void;
    /** Archive the current session (if non-empty) and deal a fresh board. */
    finishSession: () => SessionRecord | null;
    players: Player[];
    winningFruits: Fruit[];
    currentPlayer: Player;
    nextPlayer: Player;
    round: RoundResult;
    /** Raw card-level events for the current (in-progress) session. */
    history: CardEvent[];
    /** Completed, persisted sessions in chronological order. */
    sessions: SessionRecord[];
    sessionId: string;
    sessionStartedAt: number;
    isStatsOpen: boolean;
    statsTab: StatsTab;
    /** Scope key for Overview/Breakdown: "current", "last7", "all", or session id. */
    statsSessionKey: string;
    openStats: (tab?: StatsTab, sessionKey?: string) => void;
    closeStats: () => void;
    setStatsTab: (tab: StatsTab) => void;
    setStatsSessionKey: (key: string) => void;
    isHistoryOpen: boolean;
    setHistoryOpen: (open: boolean) => void;
    isSettingsOpen: boolean;
    openSettings: () => void;
    closeSettings: () => void;
};

const checkWinningCombination = (cards: Card[]) => {
    const counts: Record<Fruit, number> = {
        apple: 0,
        avocado: 0,
        banana: 0,
        grape: 0,
    };
    cards.forEach((c) => {
        counts[c.fruit] += c.count;
    });
    return Object.entries(counts)
        .filter(([, total]) => total === 5)
        .map(([fruit]) => fruit as Fruit);
};

export const GameContext = createContext<GameContextValue | null>(null);

export const GameProvider = ({
    children,
    onCorrect = () => {},
    onWrong = () => {},
}: {
    children: ReactNode;
    onCorrect?: () => void;
    onWrong?: () => void;
}) => {
    const [deck, setDeck] = useState(() => makeDeck());
    const [players, setPlayers] = useState<Player[]>(() =>
        Array.from({ length: PLAYER_COUNT }).map(() => ({ pile: new Pile() })),
    );
    const [currentPlayerIndex, setCurrentPlayer] = useState(-1);
    const [winningFruits, setWinningFruits] = useState<Fruit[]>([]);
    const [round, setRound] = useState<RoundResult>({
        correct: null,
        time: { start: null, end: null },
    });
    const [history, setHistory] = useState<CardEvent[]>([]);
    const [sessionMeta, setSessionMeta] = useState(() => ({
        id: makeId(),
        startedAt: Date.now(),
    }));
    const [sessions, setSessions] = useState<SessionRecord[]>(
        () => recoverInitialStoredStats().sessions,
    );
    const [isStatsOpen, setIsStatsOpen] = useState(false);
    const [statsTab, setStatsTab] = useState<StatsTab>("overview");
    const [statsSessionKey, setStatsSessionKey] = useState<string>("current");
    const [isHistoryOpen, setHistoryOpen] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);

    const lastDealtSlotRef = useRef(0);

    const currentPlayer = players[currentPlayerIndex]!;
    const nextPlayerIndex = (currentPlayerIndex + 1) % PLAYER_COUNT;
    const nextPlayer = players[nextPlayerIndex]!;

    const canStep = round.time.start === null || round.time.end !== null;

    // Persist the in-progress session so an interrupted session is recovered
    // and archived on the next page load.
    useEffect(() => {
        if (history.length === 0) {
            persistActiveSession(null);
            return;
        }
        persistActiveSession({
            id: sessionMeta.id,
            startedAt: sessionMeta.startedAt,
            events: history,
        });
    }, [history, sessionMeta]);

    // Keep completed session list in sync if another tab updates storage.
    useEffect(() => {
        const onStorage = (event: StorageEvent) => {
            if (event.key !== null && event.key !== STORAGE_KEY) return;
            setSessions(loadStoredStats().sessions);
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    }, []);

    const step = () => {
        let theDeck = deck;
        if (!canStep) return;
        if (winningFruits.length > 0) {
            // Reset the deck.
            theDeck = makeDeck();
            players.forEach((p) => (p.pile = new Pile()));
        }

        const nextCardIndex = Math.floor(Math.random() * theDeck.length);
        const nextCard = theDeck[nextCardIndex]!;

        const oldCard = nextPlayer.pile.addCard(nextCard);

        setDeck(() => {
            const newDeck = [...theDeck];
            newDeck.splice(nextCardIndex, 1);
            oldCard && newDeck.push(oldCard);
            return newDeck;
        });

        setPlayers(() => {
            const newPlayers = [...players];
            return newPlayers;
        });

        setCurrentPlayer(nextPlayerIndex);
        lastDealtSlotRef.current = nextPlayerIndex;

        const shownCards = players
            .map((p) => p.pile.visibleCard())
            .filter((c) => c !== null);

        setWinningFruits(() => {
            return checkWinningCombination(shownCards);
        });

        startRound();
    };

    const startRound = () => {
        setRound({ correct: null, time: { start: Date.now(), end: null } });
    };

    const endRound = (correct: boolean, userPressed: boolean) => {
        (correct ? onCorrect : onWrong)();

        const end = Date.now();
        const { start } = round.time;
        setRound({ correct, time: { start, end } });

        // Snapshot card objects so later in-place board updates cannot mutate
        // already-recorded events.
        const visibleCards = players
            .map((p) => p.pile.visibleCard())
            .filter((c): c is Card => c !== null)
            .map((c) => ({ ...c }));
        const triggerFruits =
            visibleCards.length > 0
                ? computeTriggerFruits(visibleCards)
                : [...winningFruits];
        const validOpportunity = triggerFruits.length > 0;
        const timestamp = start ?? end;

        const event: CardEvent = {
            id: makeId(),
            timestamp,
            visibleCards,
            slotIndex: lastDealtSlotRef.current,
            validOpportunity,
            triggerFruits,
            userPressed,
            reactionTime: Math.max(0, end - timestamp),
            correct: userPressed === validOpportunity,
        };

        setHistory((entries) => [...entries, event]);
    };

    const canAnswer = round.time.start !== null && round.correct === null;
    const answer = (guessWinning: boolean) => {
        if (!canAnswer) return;
        const hasWinningFruit = winningFruits.length > 0;
        const correct = guessWinning === hasWinningFruit;
        endRound(correct, guessWinning);
    };

    const bellYes = () => {
        answer(true);
    };
    const bellNo = () => {
        answer(false);
    };

    const resetBoard = () => {
        setDeck(makeDeck());
        setPlayers(
            Array.from({ length: PLAYER_COUNT }).map(() => ({
                pile: new Pile(),
            })),
        );
        setCurrentPlayer(-1);
        setWinningFruits([]);
        setRound({ correct: null, time: { start: null, end: null } });
        setHistory([]);
        setSessionMeta({ id: makeId(), startedAt: Date.now() });
    };

    const resetHistory = () => {
        resetBoard();
        persistActiveSession(null);
    };

    const finishSession = (): SessionRecord | null => {
        const events = history;
        const meta = sessionMeta;

        resetBoard();

        if (events.length === 0) {
            const current = loadStoredStats();
            saveStoredStats({ ...current, activeSession: null });
            return null;
        }

        const stored = loadStoredStats();
        const { data, record } = archiveSession(stored, {
            id: meta.id,
            startedAt: meta.startedAt,
            events,
        });
        const nextData: StoredStats = { ...data, activeSession: null };
        saveStoredStats(nextData);
        setSessions(nextData.sessions);
        return record;
    };

    const openStats = useCallback(
        (tab: StatsTab = "overview", sessionKey?: string) => {
            setStatsTab(tab);
            if (sessionKey !== undefined) {
                setStatsSessionKey(sessionKey);
            } else {
                setStatsSessionKey((prev) => {
                    // Preserve an explicit non-current scope the user chose earlier.
                    if (
                        prev !== "current" &&
                        prev !== "last7" &&
                        prev !== "all" &&
                        sessions.some((s) => s.id === prev)
                    ) {
                        return prev;
                    }
                    if (prev === "last7" || prev === "all") return prev;
                    if (history.length > 0) return "current";
                    const last = sessions[sessions.length - 1];
                    return last ? last.id : "current";
                });
            }
            setHistoryOpen(false);
            setIsSettingsOpen(false);
            setIsStatsOpen(true);
        },
        [history.length, sessions],
    );

    const closeStats = useCallback(() => {
        setIsStatsOpen(false);
    }, []);

    const handleSetHistoryOpen = useCallback((open: boolean) => {
        setHistoryOpen(open);
        if (open) {
            setIsStatsOpen(false);
            setIsSettingsOpen(false);
        }
    }, []);

    const openSettings = useCallback(() => {
        setIsStatsOpen(false);
        setHistoryOpen(false);
        setIsSettingsOpen(true);
    }, []);

    const closeSettings = useCallback(() => {
        setIsSettingsOpen(false);
    }, []);

    return (
        <GameContext.Provider
            value={{
                step,
                bellYes,
                bellNo,
                resetHistory,
                finishSession,
                players,
                winningFruits,
                currentPlayer,
                nextPlayer,
                round,
                history,
                sessions,
                sessionId: sessionMeta.id,
                sessionStartedAt: sessionMeta.startedAt,
                isStatsOpen,
                statsTab,
                statsSessionKey,
                openStats,
                closeStats,
                setStatsTab,
                setStatsSessionKey,
                isHistoryOpen,
                setHistoryOpen: handleSetHistoryOpen,
                isSettingsOpen,
                openSettings,
                closeSettings,
            }}
        >
            {children}
        </GameContext.Provider>
    );
};

export const useGame = () => {
    const game = useContext(GameContext);
    if (game === null) {
        throw new Error("useGame must be used within a GameProvider");
    }
    return game;
};
