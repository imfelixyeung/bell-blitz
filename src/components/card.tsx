import type { Card as CardType } from "@/game/deck";
import { Surface } from "@heroui/react";
import { cn } from "@heroui/styles";
import { fruitVisuals } from "./fruit-visuals";

const fruitPositions: Record<CardType["count"], string[]> = {
    1: ["col-start-2 row-start-2"],
    2: ["col-start-2 row-start-1", "col-start-2 row-start-3"],
    3: [
        "col-start-2 row-start-1",
        "col-start-2 row-start-2",
        "col-start-2 row-start-3",
    ],
    4: [
        "col-start-1 row-start-1",
        "col-start-3 row-start-1",
        "col-start-1 row-start-3",
        "col-start-3 row-start-3",
    ],
    5: [
        "col-start-1 row-start-1",
        "col-start-3 row-start-1",
        "col-start-2 row-start-2",
        "col-start-1 row-start-3",
        "col-start-3 row-start-3",
    ],
};

const Card = ({
    card,
    highlight,
    className,
}: {
    card: CardType;
    highlight: boolean;
    className: string;
}) => {
    const fruit = fruitVisuals[card.fruit];

    return (
        <Surface
            className={cn(
                "grid aspect-[1/2] w-full grid-cols-3 grid-rows-3 place-items-center p-2 sm:p-3",
                highlight && "ring ring-warning",
                className,
            )}
        >
            {fruitPositions[card.count].map((position, index) => (
                <fruit.Icon
                    key={index}
                    className={cn(
                        "stroke-3 size-7 sm:size-9 md:size-10 [@media(max-height:600px)]:size-6",
                        fruit.className,
                        position,
                    )}
                />
            ))}
        </Surface>
    );
};

const EmptyCard = () => (
    <Surface className="aspect-[1/2] w-full">{null}</Surface>
);

Card.Empty = EmptyCard;

export default Card;
