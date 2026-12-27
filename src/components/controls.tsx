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
    return (
        <div className="min-w-sm">
            {round.time.end !== null && (
                <Button fullWidth onClick={step} size="lg">
                    Next
                </Button>
            )}
            {round.correct === null && (
                <ButtonGroup className="w-full">
                    <Button onClick={bellNo} fullWidth size="lg">
                        Skip
                    </Button>
                    <Button onClick={bellYes} fullWidth size="lg">
                        Bell
                    </Button>
                </ButtonGroup>
            )}
        </div>
    );
};

export default Controls;
