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

const Card = ({ card, highlight }: { card: CardType; highlight: boolean }) => {
    const fruit = fruitData[card.fruit];

    return (
        <Surface
            className={cn(
                "grid place-items-center h-64 w-32",
                highlight && "ring ring-warning",
            )}
        >
            {Array.from({ length: card.count }).map((_, index) => (
                <fruit.Icon
                    key={index}
                    className={cn("stroke-3 size-10", fruit.className)}
                />
            ))}
        </Surface>
    );
};

const EmptyCard = () => <Surface className="h-64 w-32">{null}</Surface>;

Card.Empty = EmptyCard;

export default Card;
