import "../ravens-and-dragons.css";
import { useRef, type CSSProperties, type ReactNode } from "react";

import type { RuleDescriptionSection } from "../game-types.js";
import { useBoardSizing } from "../hooks/useBoardSizing.js";
import { RulesPanel } from "./RulesPanel.js";

interface RavensLayoutProps {
    mode: "create" | "play";
    boardDimension: number;
    board: ReactNode;
    sidePanel: ReactNode;
    ruleSections: RuleDescriptionSection[];
    children?: ReactNode;
}

const layoutModes = {
    create: {
        gridClassName: "game-layout create-layout",
        sidePanelClassName: "panel side-panel top-panel create-config-panel",
        sidePanelLabel: undefined
    },
    play: {
        gridClassName: "game-layout",
        sidePanelClassName: "game-information",
        sidePanelLabel: "Game information"
    }
};

export const RavensLayout = ({ mode, boardDimension, board, sidePanel, ruleSections, children }: RavensLayoutProps) => {
    const boardShellRef = useRef<HTMLDivElement | null>(null);
    const boardStyle = { "--board-dimension": String(boardDimension) } as CSSProperties;
    const layout = layoutModes[mode];
    useBoardSizing(boardShellRef);

    return (
        <section className="game-page ravens-page">
            <section className={layout.gridClassName} style={boardStyle}>
                <section className="board-panel">
                    <div className="board-shell" ref={boardShellRef}>
                        {board}
                    </div>
                </section>
                <section className={layout.sidePanelClassName} aria-label={layout.sidePanelLabel}>
                    {sidePanel}
                </section>
                <section className="panel side-panel top-panel rules-bottom-panel">
                    <RulesPanel sections={ruleSections} />
                </section>
            </section>
            {children}
        </section>
    );
};
