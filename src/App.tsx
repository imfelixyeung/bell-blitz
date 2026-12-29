import { cn } from "@heroui/styles";
import Card from "./components/card";
import { GameProvider, useGame } from "./game";
import "./index.css";
import History, { HistorySheet } from "./components/history";
import Results from "./components/results";
import correctSound from "@/assets/correct.wav";
import wrongSound from "@/assets/wrong.wav";
import useSound from "use-sound";
import Controls from "./components/controls";
import {
    StatisticsModal,
    StatsTriggerButton,
} from "./components/stats/statistics-modal";
import {
    SettingsModal,
    SettingsTriggerButton,
} from "./components/settings-modal";
import { useVolume } from "./settings";

const GameBoard = () => {
    const { players, currentPlayer, nextPlayer, winningFruits, round } =
        useGame();

    return (
        <div className="flex min-h-dvh flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] lg:flex-row">
            <History />
            <div className="flex w-full items-center justify-between px-3 pt-2 [@media(max-height:600px)]:pt-0 lg:hidden">
                <span className="text-xs font-bold uppercase tracking-wide">
                    Bell Blitz
                </span>
                <div className="flex items-center gap-1">
                    <StatsTriggerButton />
                    <SettingsTriggerButton className="h-8 px-2.5" />
                    <HistorySheet />
                </div>
            </div>
            <main className="flex min-w-0 flex-1 flex-col items-center justify-center gap-3 px-3 py-4 sm:gap-4 sm:px-4 [@media(max-height:600px)]:gap-2 [@media(max-height:600px)]:py-2">
                <Results />
                <div className="w-full max-w-[min(28rem,48dvh)] sm:max-w-[min(32rem,48dvh)] [@media(max-height:600px)]:max-w-[min(28rem,44dvh)]">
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
                <Controls />
            </main>
        </div>
    );
};

export function App() {
    const [volume, setVolume] = useVolume();
    const [playCorrect] = useSound(correctSound, { volume });
    const [playWrong] = useSound(wrongSound, { volume });

    return (
        <GameProvider
            onCorrect={() => void playCorrect()}
            onWrong={() => void playWrong()}
        >
            <GameBoard />
            <StatisticsModal />
            <SettingsModal volume={volume} onVolumeChange={setVolume} />
        </GameProvider>
    );
}

export default App;
