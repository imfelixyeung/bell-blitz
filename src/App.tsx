import { cn } from "@heroui/styles";
import Card from "./components/card";
import { useGame } from "./game";
import "./index.css";
import { useHotkeys } from "@tanstack/react-hotkeys";
import History from "./components/history";
import Results from "./components/results";
import correctSound from "@/assets/correct.wav";
import wrongSound from "@/assets/wrong.wav";
import useSound from "use-sound";

export function App() {
    const [playCorrect] = useSound(correctSound);
    const [playWrong] = useSound(wrongSound);

    const game = useGame({
        onCorrect: () => void playCorrect(),
        onWrong: () => void playWrong(),
    });

    useHotkeys([
        { hotkey: "ArrowUp", callback: () => game.step() },
        { hotkey: "ArrowDown", callback: () => game.step() },
        { hotkey: "ArrowLeft", callback: () => game.bellNo() },
        { hotkey: "ArrowRight", callback: () => game.bellYes() },
    ]);

    return (
        <div className="flex min-h-screen">
            <History entries={game.history} onReset={game.resetHistory} />
            <main className="flex flex-1 flex-col justify-center items-center gap-3">
                <Results round={game.round} />
                <div className="flex">
                    <div className="grid grid-cols-3 grid-rows-2">
                        {game.players.map((player, index) => {
                            return (
                                <div
                                    className={cn(
                                        "border",
                                        game.round.correct !== null &&
                                            game.nextPlayer === player &&
                                            "border-b-warning",
                                        game.currentPlayer === player &&
                                            "animate-in zoom-in",
                                    )}
                                    key={index}
                                >
                                    {player.card ? (
                                        <Card
                                            card={player.card}
                                            highlight={
                                                game.round.time.end !== null &&
                                                game.winningFruits.includes(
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
}

export default App;
