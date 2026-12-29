import type { Card, Fruit, FruitCount } from "@/game/deck";
import { computeSummary, computeTriggerFruits } from "./compute";
import type { CardEvent, SessionRecord } from "./types";

let nextId = 1;

export const card = (fruit: Fruit, count: FruitCount): Card => ({
    fruit,
    count,
});

/** Build a card list from shorthand, e.g. { apple: 3, grape: 2 }. */
export const boardFromCounts = (
    counts: Partial<Record<Fruit, number>>,
): Card[] => {
    const cards: Card[] = [];
    for (const [fruit, count] of Object.entries(counts) as [Fruit, number][]) {
        let remaining = count;
        while (remaining > 0) {
            const slice = Math.min(5, remaining) as FruitCount;
            cards.push({ fruit, count: slice });
            remaining -= slice;
        }
    }
    return cards;
};

export type MakeEventOptions = {
    visibleCards: Card[];
    userPressed: boolean;
    reactionTime: number;
    timestamp?: number;
    id?: string;
    slotIndex?: number;
};

export const makeEvent = ({
    visibleCards,
    userPressed,
    reactionTime,
    timestamp = 1_700_000_000_000 + nextId * 10_000,
    id,
    slotIndex = 0,
}: MakeEventOptions): CardEvent => {
    const triggerFruits = computeTriggerFruits(visibleCards);
    const validOpportunity = triggerFruits.length > 0;
    const eventId = id ?? `evt-${nextId++}`;
    return {
        id: eventId,
        timestamp,
        visibleCards,
        slotIndex,
        validOpportunity,
        triggerFruits,
        userPressed,
        reactionTime,
        correct: userPressed === validOpportunity,
    };
};

/** Non-five board with a single fruit count (1, 2, 3, or 4). */
export const nonFiveBoard = (count: 1 | 2 | 3 | 4 = 2): Card[] => [
    card("apple", count),
];

/** Five board where apple totals five. */
export const fiveBoardApple = (): Card[] => [card("apple", 5)];

export const makeSession = (
    events: CardEvent[],
    overrides: Partial<SessionRecord> = {},
): SessionRecord => {
    const id = overrides.id ?? `session-${nextId++}`;
    const startedAt =
        overrides.startedAt ?? events[0]?.timestamp ?? 1_700_000_000_000;
    return {
        id,
        number: overrides.number ?? nextId,
        startedAt,
        endedAt:
            overrides.endedAt ??
            (events[events.length - 1]?.timestamp ?? startedAt) + 1000,
        summary: overrides.summary ?? computeSummary(events),
        events,
        ...overrides,
    };
};
