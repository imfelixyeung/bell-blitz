import { useGame } from "@/game";
import { Button, Label, Modal, Slider } from "@heroui/react";
import { cn } from "@heroui/styles";
import { Settings as SettingsIcon, Volume2 } from "lucide-react";

export const SettingsTriggerButton = ({
    className,
    variant = "ghost",
}: {
    className?: string;
    variant?: "ghost" | "secondary";
}) => {
    const { openSettings } = useGame();
    return (
        <Button
            size="sm"
            variant={variant}
            className={cn("gap-1.5 touch-manipulation", className)}
            onPress={openSettings}
        >
            <SettingsIcon className="size-4" />
            Settings
        </Button>
    );
};

export const SettingsModal = ({
    volume,
    onVolumeChange,
}: {
    volume: number;
    onVolumeChange: (value: number) => void;
}) => {
    const { isSettingsOpen, closeSettings } = useGame();

    return (
        <Modal
            isOpen={isSettingsOpen}
            onOpenChange={(open) => {
                if (!open) closeSettings();
            }}
        >
            <Modal.Backdrop>
                <Modal.Container size="sm" placement="center">
                    <Modal.Dialog className="w-full max-w-sm gap-0 rounded-2xl text-foreground sm:rounded-3xl">
                        <Modal.CloseTrigger />
                        <Modal.Header>
                            <Modal.Heading>Settings</Modal.Heading>
                        </Modal.Header>
                        <Modal.Body>
                            <Slider
                                value={volume}
                                onChange={(next) => {
                                    if (typeof next === "number") {
                                        onVolumeChange(next);
                                    }
                                }}
                                minValue={0}
                                maxValue={1}
                                step={0.05}
                                formatOptions={{ style: "percent" }}
                                className="w-full"
                            >
                                <Label>Sound volume</Label>
                                <Slider.Output />
                                <Slider.Track>
                                    <Slider.Fill />
                                    <Slider.Thumb />
                                </Slider.Track>
                                <Slider.Marks>
                                    <Slider.Mark value={0}>Off</Slider.Mark>
                                    <Slider.Mark value={1}>Max</Slider.Mark>
                                </Slider.Marks>
                            </Slider>
                        </Modal.Body>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal>
    );
};

export default SettingsModal;
