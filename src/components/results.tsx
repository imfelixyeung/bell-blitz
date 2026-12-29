import { formatDuration } from "@/format";
import { useGame } from "@/game";
import { cn } from "@heroui/styles";
import { useEffect, useState } from "react";

const Results = () => {
    const { round } = useGame();

    return (
        <div
            className={cn(
                "flex h-10 w-full max-w-[min(28rem,48dvh)] items-center justify-center gap-3 rounded-md font-bold sm:max-w-[min(32rem,48dvh)] [@media(max-height:600px)]:max-w-[min(28rem,44dvh)]",
                round.correct === true && "bg-success text-success-foreground",
                round.correct === false && "bg-danger text-danger-foreground",
                round.correct === null && "bg-default-100 text-foreground",
            )}
        >
            <span className="uppercase">
                {round.correct === true && "Correct"}
                {round.correct === false && "Wrong"}
                {round.correct === null && "Spot 5 of a kind"}
            </span>
            <Timer />
        </div>
    );
};

const Timer = () => {
    const { round } = useGame();
    const [duration, setDuration] = useState(0);

    useEffect(() => {
        if (round.time.start === null) {
            setDuration(0);
            return;
        }
        const start = round.time.start;
        const tick = () => {
            const end = round.time.end ?? Date.now();
            setDuration(Math.max(0, end - start));
        };
        tick();
        const interval = setInterval(tick, 10);
        return () => clearInterval(interval);
    }, [round]);

    return <div>{formatDuration(duration)}</div>;
};

export default Results;
