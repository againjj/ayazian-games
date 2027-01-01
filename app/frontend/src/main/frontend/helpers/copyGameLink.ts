import { buildGamePlayPath } from "@ayaziangames/platform-frontend/game-entry";

export const copyGameLink = async (gameName: string, gameId: string): Promise<void> => {
    const label = `${gameName}: ${gameId}`;
    const url = new URL(buildGamePlayPath(gameId), window.location.origin).href;
    const text = `${label} (${url})`;
    if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
        const link = document.createElement("a");
        link.href = url;
        link.textContent = label;
        try {
            await navigator.clipboard.write([new ClipboardItem({
                "text/html": new Blob([link.outerHTML], { type: "text/html" }),
                "text/plain": new Blob([text], { type: "text/plain" })
            })]);
            return;
        } catch {
            // Some browsers expose rich clipboard writes but only allow plain text.
        }
    }
    await navigator.clipboard.writeText(text);
};
