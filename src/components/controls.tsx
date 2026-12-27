import { useGame } from "@/game";
import { Button, ButtonGroup } from "@heroui/react";
import { useHotkeys } from "@tanstack/react-hotkeys";
import React from "react";

const Controls = () => {
    const { round, step, bellYes, bellNo } = useGame();
    useHotkeys([
        { hotkey: "ArrowUp", callback: step },
        { hotkey: "ArrowDown", callback: step },
        { hotkey: "ArrowLeft", callback: bellNo },
        { hotkey: "ArrowRight", callback: bellYes },
    ]);

    const canStep = round.time.start === null || round.time.end !== null;
    const canAnswer = round.time.start !== null && round.correct === null;

    return (
        <div className="w-full max-w-[min(28rem,48dvh)] sm:max-w-[min(32rem,48dvh)] [@media(max-height:600px)]:max-w-[min(28rem,44dvh)]">
            {canStep && (
                <Button
                    fullWidth
                    onClick={step}
                    size="lg"
                    className="min-h-12 touch-manipulation"
                >
                    {round.time.start === null ? "Deal" : "Next"}
                </Button>
            )}
            {canAnswer && (
                <ButtonGroup className="w-full">
                    <Button
                        onClick={bellNo}
                        fullWidth
                        size="lg"
                        className="min-h-12 touch-manipulation"
                    >
                        Skip
                    </Button>
                    <Button
                        onClick={bellYes}
                        fullWidth
                        size="lg"
                        className="min-h-12 touch-manipulation"
                    >
                        Bell
                    </Button>
                </ButtonGroup>
            )}
            <p className="mt-2 hidden text-center text-xs text-muted sm:block [@media(max-height:600px)]:hidden">
                Arrow keys: Up/Down next, Left skip, Right bell
            </p>
        </div>
    );
};

export default Controls;
