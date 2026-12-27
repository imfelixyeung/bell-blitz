import type { Card as CardType, Fruit } from "@/game/deck";
import { Surface } from "@heroui/react";
import { cn } from "@heroui/styles";
import {
    AppleIcon,
    AvocadoIcon,
    BananaIcon,
    GrapeIcon,
    type LucideIcon,
} from "lucide-react";

const fruitData: Record<Fruit, { Icon: LucideIcon; className: string }> = {
    apple: { Icon: AppleIcon, className: "text-red-600 fill-red-600" },
    avocado: {
        Icon: AvocadoIcon,
        className: "text-green-600 fill-green-600",
    },
    banana: {
        Icon: BananaIcon,
        className: "text-yellow-600 fill-yellow-600",
    },
    grape: {
        Icon: GrapeIcon,
        className: "text-indigo-600 fill-indigo-600",
    },
};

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

const Card = ({ card, highlight }: { card: CardType; highlight: boolean }) => {
    const fruit = fruitData[card.fruit];

    return (
        <Surface
            className={cn(
                "grid aspect-[1/2] w-full grid-cols-3 grid-rows-3 place-items-center p-2 sm:p-3",
                highlight && "ring ring-warning",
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
