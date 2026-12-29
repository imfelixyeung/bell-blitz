import { useGame } from "@/game";
import { useCallback } from "react";

/**
 * Archive the live session (if it has answers) and open the post-session
 * Overview dashboard for that session.
 */
export const useFinishAndReviewSession = () => {
    const { finishSession, openStats, history } = useGame();

    return useCallback(() => {
        if (history.length === 0) {
            openStats("overview");
            return;
        }
        const record = finishSession();
        openStats("overview", record ? record.id : "current");
    }, [finishSession, history.length, openStats]);
};
