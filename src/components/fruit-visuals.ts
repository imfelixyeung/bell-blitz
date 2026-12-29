import { fruitLabels, type Fruit } from "@/game/deck";
import {
    AppleIcon,
    AvocadoIcon,
    BananaIcon,
    GrapeIcon,
    type LucideIcon,
} from "lucide-react";

export const fruitVisuals: Record<
    Fruit,
    { label: string; Icon: LucideIcon; className: string }
> = {
    apple: {
        label: fruitLabels.apple,
        Icon: AppleIcon,
        className: "text-red-600 fill-red-600",
    },
    avocado: {
        label: fruitLabels.avocado,
        Icon: AvocadoIcon,
        className: "text-green-600 fill-green-600",
    },
    banana: {
        label: fruitLabels.banana,
        Icon: BananaIcon,
        className: "text-yellow-600 fill-yellow-600",
    },
    grape: {
        label: fruitLabels.grape,
        Icon: GrapeIcon,
        className: "text-indigo-600 fill-indigo-600",
    },
};
