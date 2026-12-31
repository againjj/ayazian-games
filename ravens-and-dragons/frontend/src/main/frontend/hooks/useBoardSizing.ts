import { useEffect, type RefObject } from "react";

export const useBoardSizing = (
    boardShellRef: RefObject<HTMLDivElement | null>,
    isEnabled = true
): void => {
    useEffect(() => {
        const boardShell = boardShellRef.current;
        if (!isEnabled || !boardShell) return;

        const gameArea = boardShell.closest<HTMLElement>(".game-layout");
        if (!gameArea) return;

        const updateBoardSize = (): void => {
            const phoneLayout = window.matchMedia("(max-width: 500px)").matches;
            const boardAreaSize = phoneLayout
                ? gameArea.clientWidth
                : Math.min(gameArea.clientHeight, gameArea.clientWidth * 2 / 3);
            const nextSize = `${Math.max(0, boardAreaSize)}px`;
            if (gameArea.style.getPropertyValue("--board-area-size") !== nextSize) {
                gameArea.style.setProperty("--board-area-size", nextSize);
            }
        };

        const resizeObserver = new ResizeObserver(updateBoardSize);
        resizeObserver.observe(gameArea);
        window.addEventListener("resize", updateBoardSize);
        updateBoardSize();
        return () => {
            resizeObserver.disconnect();
            window.removeEventListener("resize", updateBoardSize);
        };
    }, [boardShellRef, isEnabled]);
};
