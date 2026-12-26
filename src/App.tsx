import { cn } from "@heroui/styles";
import Card from "./components/card";
import { useGame } from "./game";
import "./index.css";
import { useHotkeys } from "@tanstack/react-hotkeys";
import Results from "./components/results";

export function App() {
    const game = useGame();
    useHotkeys([
        { hotkey: "ArrowUp", callback: () => game.step() },
        { hotkey: "ArrowDown", callback: () => game.step() },
        { hotkey: "ArrowLeft", callback: () => game.bellNo() },
        { hotkey: "ArrowRight", callback: () => game.bellYes() },
    ]);

    return (
        <div className="flex flex-col justify-center items-center min-h-screen gap-3">
            <Results round={game.round} />
            <div className="flex">
                <div className="grid grid-cols-3 grid-rows-2">
                    {game.players.map((player, index) => {
                        return (
                            <div
                                className={cn(
                                    "border",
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
        </div>
    );
}

export default App;
