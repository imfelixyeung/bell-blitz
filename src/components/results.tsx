import { formatDuration } from "@/format";
import type { RoundResult } from "@/game";
import { cn } from "@heroui/styles";
import { useEffect, useState } from "react";

const Results = ({ round }: { round: RoundResult }) => {
    return (
        <div
            className={cn(
                "h-8 flex justify-center items-center font-bold min-w-sm gap-3",
                round.correct === true && "bg-success text-success-foreground",
                round.correct === false && "bg-danger text-danger-foreground",
            )}
        >
            <span className="uppercase">
                <>{round.correct === true && "Correct"}</>
                <>{round.correct === false && "Wrong"}</>
            </span>
            <Timer round={round} />
        </div>
    );
};

const Timer = ({ round }: { round: RoundResult }) => {
    const [duration, setDuration] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => {
            if (!round.time.start) return;
            const end = round.time.end ?? Date.now();
            setDuration(end - round.time.start);
        }, 10);
        return () => clearInterval(interval);
    }, [round]);

    return <div>{formatDuration(duration)}</div>;
};

export default Results;
