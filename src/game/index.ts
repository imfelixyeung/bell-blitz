import { useState } from "react";
import { makeDeck, type Card, type Fruit } from "./deck";

const PLAYER_COUNT = 6;

export type RoundResult = {
    correct: boolean | null;
    time: { start: number | null; end: number | null };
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

export const useGame = ({
    onCorrect,
    onWrong,
}: {
    onCorrect: () => void;
    onWrong: () => void;
}) => {
    const [deck, setDeck] = useState(() => makeDeck());
    const [players, setPlayers] = useState(() =>
        Array.from({ length: PLAYER_COUNT }).map(() => ({
            card: null as Card | null,
        })),
    );
    const [currentPlayerIndex, setCurrentPlayer] = useState(-1);
    const [winningFruits, setWinningFruits] = useState<Fruit[]>([]);
    const [round, setRound] = useState<RoundResult>({
        correct: null,
        time: { start: null, end: null },
    });

    const currentPlayer = players[currentPlayerIndex]!;
    const nextPlayerIndex = (currentPlayerIndex + 1) % PLAYER_COUNT;
    const nextPlayer = players[nextPlayerIndex]!;

    const canStep = round.time.start === null || round.time.end !== null;

    const step = () => {
        let theDeck = deck;
        if (!canStep) return;
        if (winningFruits.length > 0) {
            // Reset the deck.
            theDeck = makeDeck();
            players.forEach((p) => (p.card = null));
        }

        const nextCardIndex = Math.floor(Math.random() * theDeck.length);
        const nextCard = theDeck[nextCardIndex]!;

        const oldCard = nextPlayer.card;
        nextPlayer.card = nextCard;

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

        const shownCards = players.map((p) => p.card).filter((c) => c !== null);

        setWinningFruits(() => {
            return checkWinningCombination(shownCards);
        });

        startRound();
    };

    const startRound = () => {
        setRound({ correct: null, time: { start: Date.now(), end: null } });
    };
    const endRound = (correct: boolean) => {
        (correct ? onCorrect : onWrong)();

        setRound(({ time: { start } }) => ({
            correct,
            time: { start, end: Date.now() },
        }));
    };

    const canAnswer = round.time.start !== null && round.correct === null;
    const answer = (guessWinning: boolean) => {
        if (!canAnswer) return;
        const hasWinningFruit = winningFruits.length > 0;
        const correct = guessWinning === hasWinningFruit;
        endRound(correct);
    };

    const bellYes = () => {
        answer(true);
    };
    const bellNo = () => {
        answer(false);
    };

    return {
        step,
        bellYes,
        bellNo,
        players,
        winningFruits,
        currentPlayer,
        nextPlayer,
        round,
    };
};
