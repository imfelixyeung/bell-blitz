import type { RoundResult } from "@/game";
import { cn } from "@heroui/styles";

const Results = ({ round }: { round: RoundResult }) => {
    return (
        <div
            className={cn(
                "h-8 uppercase flex justify-center items-center font-bold min-w-sm",
                round.correct === true && "bg-success text-success-foreground",
                round.correct === false && "bg-danger text-danger-foreground",
            )}
        >
            <>{round.correct === true && "Correct"}</>
            <>{round.correct === false && "Wrong"}</>
        </div>
    );
};

export default Results;
