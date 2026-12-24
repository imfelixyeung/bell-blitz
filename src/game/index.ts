import { useState } from "react";
import { makeDeck, type Card, type Fruit } from "./deck";

const PLAYER_COUNT = 6;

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

export const useGame = () => {
    const [deck, setDeck] = useState(() => makeDeck());
    const [players, setPlayers] = useState(() =>
        Array.from({ length: PLAYER_COUNT }).map(() => ({
            card: null as Card | null,
        })),
    );
    const [currentPlayerIndex, setCurrentPlayer] = useState(0);
    const [winningFruits, setWinningFruits] = useState<Fruit[]>([]);

    const currentPlayer = players[currentPlayerIndex]!;
    const nextPlayerIndex = (currentPlayerIndex + 1) % PLAYER_COUNT;
    const nextPlayer = players[nextPlayerIndex]!;

    const step = () => {
        const nextCardIndex = Math.floor(Math.random() * deck.length);
        const nextCard = deck[nextCardIndex]!;

        const oldCard = nextPlayer.card;
        nextPlayer.card = nextCard;

        setDeck(() => {
            const newDeck = [...deck];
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
    };

    return { step, players, winningFruits, currentPlayer, nextPlayer };
};
