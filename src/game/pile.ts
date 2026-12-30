import type { Card } from "./deck";

export class Pile {
    /** Maximum amount of cards the pile can hold */
    private static MAX_CARD = 3;
    public cards: Card[] = [];

    public addCard(card: Card): Card | null {
        this.cards.push(card);
        if (this.cards.length > Pile.MAX_CARD) {
            return this.cards.shift() ?? null;
        }
        return null;
    }

    public visibleCard(): Card | null {
        if (this.cards.length === 0) return null;
        return this.cards[this.cards.length - 1]!;
    }
}
