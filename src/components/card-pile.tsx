import type { Pile } from "@/game/pile";
import React from "react";
import Card from "./card";
import { useGame } from "@/game";
import { cn } from "@heroui/styles";

const CardPile = ({
    pile,
    currentPlayer,
}: {
    pile: Pile;
    currentPlayer: boolean;
}) => {
    const visibleCard = pile.visibleCard();
    const { winningFruits, round } = useGame();
    return (
        <div className="grid grid-cols-1 grid-rows-1">
            {visibleCard === null && <Card.Empty />}

            {pile.cards.map((card, index) => (
                <Card
                    key={index}
                    card={card}
                    highlight={
                        round.time.end !== null &&
                        winningFruits.includes(card.fruit)
                    }
                    className={cn(
                        "col-start-1 row-start-1",
                        card === visibleCard &&
                            currentPlayer &&
                            "animate-in zoom-in slide-in-from-bottom-50 fade-in",
                    )}
                />
            ))}
        </div>
    );
};

export default CardPile;
