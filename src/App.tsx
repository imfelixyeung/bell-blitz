import { cn } from "@heroui/styles";
import Card from "./components/card";
import { useGame } from "./game";
import "./index.css";

export function App() {
    const game = useGame();

    return (
        <div>
            <div className="grid grid-cols-6">
                {game.players.map((player, index) => {
                    return (
                        <div
                            className={cn(
                                "border",
                                game.nextPlayer === player &&
                                    "border-b-warning",
                            )}
                            key={index}
                        >
                            {player.card && (
                                <Card
                                    card={player.card}
                                    highlight={game.winningFruits.includes(
                                        player.card.fruit,
                                    )}
                                />
                            )}
                        </div>
                    );
                })}
            </div>
            <button onClick={game.step}>Step</button>
        </div>
    );
}

export default App;
