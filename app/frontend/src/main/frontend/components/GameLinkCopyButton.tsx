import { useEffect, useState } from "react";
import { copyGameLink } from "../helpers/copyGameLink.js";

export const GameLinkCopyButton = ({ gameName, gameId }: { gameName: string; gameId: string }) => {
    const [feedback, setFeedback] = useState<{ succeeded: boolean } | null>(null);

    useEffect(() => {
        if (feedback === null) return;
        const timer = window.setTimeout(() => setFeedback(null), 1000);
        return () => window.clearTimeout(timer);
    }, [feedback]);

    return (
        <button
            type="button"
            className="icon-button user-menu-copy"
            aria-label={`Copy link to ${gameName}: ${gameId}`}
            title={`Copy link to ${gameName}: ${gameId}`}
            onClick={async () => {
                try {
                    await copyGameLink(gameName, gameId);
                    setFeedback({ succeeded: true });
                } catch {
                    setFeedback({ succeeded: false });
                }
            }}
        >
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                role="img"
                aria-label={feedback === null ? "Copy link" : feedback.succeeded ? "Link copied" : "Copy failed"}
            >
                {feedback === null ? (
                    <>
                        <rect x="8" y="8" width="12" height="12" rx="2" />
                        <path d="M16 8V4H4v12h4" />
                    </>
                ) : feedback.succeeded ? (
                    <path d="m5 12 4 4L19 6" />
                ) : (
                    <path d="m6 6 12 12M6 18 18 6" />
                )}
            </svg>
        </button>
    );
};
