import { cn } from "@heroui/styles";
import Card from "./components/card";
import { GameProvider, useGame } from "./game";
import "./index.css";
import { useHotkeys } from "@tanstack/react-hotkeys";
import History from "./components/history";
import Results from "./components/results";
import correctSound from "@/assets/correct.wav";
import wrongSound from "@/assets/wrong.wav";
import useSound from "use-sound";

const GameBoard = () => {
    const {
        step,
        bellYes,
        bellNo,
        players,
        currentPlayer,
        nextPlayer,
        winningFruits,
        round,
    } = useGame();

    useHotkeys([
        { hotkey: "ArrowUp", callback: step },
        { hotkey: "ArrowDown", callback: step },
        { hotkey: "ArrowLeft", callback: bellNo },
        { hotkey: "ArrowRight", callback: bellYes },
    ]);

    return (
        <div className="flex min-h-screen">
            <History />
            <main className="flex flex-1 flex-col justify-center items-center gap-3">
                <Results />
                <div className="flex">
                    <div className="grid grid-cols-3 grid-rows-2">
                        {players.map((player, index) => {
                            return (
                                <div
                                    className={cn(
                                        "border",
                                        round.correct !== null &&
                                            nextPlayer === player &&
                                            "border-b-warning",
                                        currentPlayer === player &&
                                            "animate-in zoom-in",
                                    )}
                                    key={index}
                                >
                                    {player.card ? (
                                        <Card
                                            card={player.card}
                                            highlight={
                                                round.time.end !== null &&
                                                winningFruits.includes(
                                                    player.card.fruit,
                                                )
                                            }
                                        />
                                    ) : (
                                        <Card.Empty />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </main>
        </div>
    );
};

export function App() {
    const [playCorrect] = useSound(correctSound);
    const [playWrong] = useSound(wrongSound);

    return (
        <GameProvider
            onCorrect={() => void playCorrect()}
            onWrong={() => void playWrong()}
        >
            <GameBoard />
        </GameProvider>
    );
}

export default App;
