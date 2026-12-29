import { useGame } from "@/game";
import {
    STORAGE_KEY,
    buildExportPayload,
    downloadJson,
    loadStoredStats,
    resolveScopeData,
    type StatsTab,
} from "@/stats";
import { Button } from "@heroui/react";
import { Modal, Tabs } from "@heroui/react";
import { cn } from "@heroui/styles";
import { useHotkeys } from "@tanstack/react-hotkeys";
import { BarChart3, Download, Grid3X3, TrendingUp } from "lucide-react";
import { useMemo } from "react";
import { BreakdownTab } from "./breakdown-tab";
import { OverviewTab } from "./overview-tab";
import { ProgressTab } from "./progress-tab";

export const StatsTriggerButton = ({ className }: { className?: string }) => {
    const { openStats } = useGame();
    return (
        <Button
            size="sm"
            variant="ghost"
            className={cn("h-8 gap-1.5 px-2.5 touch-manipulation", className)}
            onPress={() => openStats("overview")}
        >
            <BarChart3 className="size-4" />
            Stats
        </Button>
    );
};

const TABS: {
    id: StatsTab;
    label: string;
    icon: typeof BarChart3;
}[] = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "breakdown", label: "Breakdown", icon: Grid3X3 },
    { id: "progress", label: "Progress", icon: TrendingUp },
];

export const StatisticsModal = () => {
    const {
        isStatsOpen,
        closeStats,
        openStats,
        statsTab,
        setStatsTab,
        statsSessionKey,
        sessions,
        history,
        sessionId,
        sessionStartedAt,
        isHistoryOpen,
        isSettingsOpen,
    } = useGame();

    // Global "S" shortcut to open statistics (never fires while an overlay is
    // open or while typing in an input/select/textarea).
    useHotkeys([
        {
            hotkey: "S",
            callback: () => openStats("overview"),
            options: {
                enabled: !isStatsOpen && !isHistoryOpen && !isSettingsOpen,
                ignoreInputs: true,
                preventDefault: true,
            },
        },
    ]);

    const scopeData = useMemo(
        () =>
            resolveScopeData(
                statsSessionKey,
                sessions,
                history,
                sessionStartedAt,
            ),
        [statsSessionKey, sessions, history, sessionStartedAt],
    );

    const handleExport = () => {
        const stored = loadStoredStats();
        const payload = buildExportPayload(
            {
                ...stored,
                sessions,
                nextSessionNumber: Math.max(
                    stored.nextSessionNumber,
                    ...sessions.map((s) => s.number + 1),
                    1,
                ),
            },
            history.length > 0 ? { id: sessionId, events: history } : null,
        );
        const dateStamp = new Date().toISOString().slice(0, 10);
        downloadJson(`bell-blitz-stats-${dateStamp}.json`, payload);
    };

    return (
        <Modal
            isOpen={isStatsOpen}
            onOpenChange={(open) => {
                if (!open) closeStats();
            }}
        >
            <Modal.Backdrop>
                <Modal.Container
                    size="lg"
                    placement="center"
                    className="p-2 sm:p-4"
                >
                    <Modal.Dialog className="h-[94dvh] max-h-[60rem] w-full max-w-6xl gap-0 overflow-hidden rounded-2xl p-0 text-foreground sm:h-[90dvh] sm:rounded-3xl">
                        <Tabs
                            selectedKey={statsTab}
                            onSelectionChange={(key) =>
                                setStatsTab(key as StatsTab)
                            }
                            className="flex h-full min-h-0 w-full flex-col gap-0"
                        >
                            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
                                <div className="min-w-0 pr-6">
                                    <Modal.Heading className="text-lg font-extrabold tracking-tight text-foreground sm:text-xl">
                                        Statistics
                                    </Modal.Heading>
                                    <p className="mt-0.5 text-xs text-muted sm:text-sm">
                                        Fast · Accurate · Consistent — speed is
                                        never optimised at the cost of accuracy
                                    </p>
                                </div>
                                <div
                                    className="flex shrink-0 items-center gap-2 pr-8 sm:pr-9"
                                    title={`Download all saved sessions and current events as JSON (${STORAGE_KEY})`}
                                >
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        className="gap-1.5"
                                        onPress={handleExport}
                                    >
                                        <Download className="size-3.5" />
                                        <span className="hidden sm:inline">
                                            Export JSON
                                        </span>
                                    </Button>
                                </div>
                            </div>
                            <Modal.CloseTrigger />

                            <div className="shrink-0 border-b border-border px-4 pt-2 sm:px-6">
                                <Tabs.ListContainer className="w-full">
                                    <Tabs.List className="grid w-full grid-cols-3">
                                        {TABS.map((tab) => {
                                            const Icon = tab.icon;
                                            return (
                                                <Tabs.Tab
                                                    key={tab.id}
                                                    id={tab.id}
                                                    className="w-full justify-center px-2 text-xs sm:text-sm"
                                                >
                                                    <span className="flex items-center justify-center gap-1.5">
                                                        <Icon className="size-3.5 sm:size-4" />
                                                        {tab.label}
                                                    </span>
                                                    <Tabs.Indicator />
                                                </Tabs.Tab>
                                            );
                                        })}
                                    </Tabs.List>
                                </Tabs.ListContainer>
                            </div>

                            <Modal.Body className="min-h-0 flex-1 overflow-y-auto bg-surface-secondary/30 p-0 text-foreground">
                                <div className="p-3 sm:p-5">
                                    <Tabs.Panel
                                        id="overview"
                                        className="p-0 outline-none"
                                    >
                                        <OverviewTab data={scopeData} />
                                    </Tabs.Panel>
                                    <Tabs.Panel
                                        id="breakdown"
                                        className="p-0 outline-none"
                                    >
                                        <BreakdownTab data={scopeData} />
                                    </Tabs.Panel>
                                    <Tabs.Panel
                                        id="progress"
                                        className="p-0 outline-none"
                                    >
                                        <ProgressTab />
                                    </Tabs.Panel>
                                </div>
                            </Modal.Body>
                        </Tabs>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal>
    );
};

export default StatisticsModal;
