import { useGame } from "@/game";
import { Button, ButtonGroup } from "@heroui/react";
import { useHotkeys } from "@tanstack/react-hotkeys";

const Controls = () => {
    const {
        round,
        step,
        bellYes,
        bellNo,
        isStatsOpen,
        isHistoryOpen,
        isSettingsOpen,
    } = useGame();
    const gameHotkeysEnabled =
        !isStatsOpen && !isHistoryOpen && !isSettingsOpen;

    useHotkeys(
        [
            { hotkey: "ArrowUp", callback: step },
            { hotkey: "ArrowDown", callback: step },
            { hotkey: "ArrowLeft", callback: bellNo },
            { hotkey: "ArrowRight", callback: bellYes },
        ],
        { enabled: gameHotkeysEnabled },
    );

    const canStep = round.time.start === null || round.time.end !== null;
    const canAnswer = round.time.start !== null && round.correct === null;

    return (
        <div className="flex flex-col grow w-full max-w-[min(28rem,48dvh)] sm:max-w-[min(32rem,48dvh)] [@media(max-height:600px)]:max-w-[min(28rem,44dvh)]">
            <ButtonGroup className="w-full h-full grow grid grid-cols-2">
                {canStep && (
                    <Button
                        fullWidth
                        onClick={step}
                        size="lg"
                        variant="tertiary"
                        className="touch-manipulation h-full col-span-2"
                    >
                        {round.time.start === null ? "Deal" : "Next"}
                    </Button>
                )}
                {canAnswer && (
                    <>
                        <Button
                            onClick={bellNo}
                            fullWidth
                            size="lg"
                            variant="tertiary"
                            className="touch-manipulation h-full"
                        >
                            Skip
                        </Button>
                        <Button
                            onClick={bellYes}
                            fullWidth
                            size="lg"
                            variant="tertiary"
                            className="touch-manipulation h-full"
                        >
                            <ButtonGroup.Separator />
                            Bell
                        </Button>
                    </>
                )}
            </ButtonGroup>
            <p className="mt-2 hidden text-center text-xs text-muted sm:block [@media(max-height:600px)]:hidden">
                Arrow keys: Up/Down next, Left skip, Right bell · S stats
            </p>
        </div>
    );
};

export default Controls;
