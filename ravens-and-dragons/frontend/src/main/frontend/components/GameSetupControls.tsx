import type { ReactNode } from "react";

import { supportedBoardSizes } from "../board-geometry.js";
import type { RuleConfigurationSummary, Side } from "../game-types.js";
import { WrappingSelect } from "./WrappingSelect.js";

interface GameSetupControlsProps {
    availableRuleConfigurations: RuleConfigurationSummary[];
    selectedRuleConfigurationId: string;
    selectedStartingSide: Side;
    selectedBoardSize: number;
    isDisabled: boolean;
    onSelectRuleConfiguration: (ruleConfigurationId: string) => void;
    onSelectStartingSide: (side: Side) => void;
    onSelectBoardSize: (boardSize: number) => void;
    startGameHint?: ReactNode;
    publiclyListed: boolean;
    onPubliclyListedChange: (publiclyListed: boolean) => void;
    explicitCaptures: boolean;
    onExplicitCapturesChange: (explicitCaptures: boolean) => void;
    onStartGame?: () => void | Promise<void>;
}

export const GameSetupControls = ({
    availableRuleConfigurations,
    selectedRuleConfigurationId,
    selectedStartingSide,
    selectedBoardSize,
    isDisabled,
    onSelectRuleConfiguration,
    onSelectStartingSide,
    onSelectBoardSize,
    startGameHint,
    publiclyListed,
    onPubliclyListedChange,
    explicitCaptures,
    onExplicitCapturesChange,
    onStartGame
}: GameSetupControlsProps) => {
    const showSizeAndSideSelectors = selectedRuleConfigurationId === "free-play";
    const startButtonDisabled = isDisabled || !onStartGame;

    return (
        <>
            <div className="control-row">
                <label className="control-label" htmlFor="rule-configuration-select">
                    Play Style
                </label>
                <WrappingSelect selectedLabel={availableRuleConfigurations.find(
                    (configuration) => configuration.id === selectedRuleConfigurationId
                )?.name ?? selectedRuleConfigurationId}>
                    <select
                        id="rule-configuration-select"
                        value={selectedRuleConfigurationId}
                        disabled={isDisabled}
                        onChange={(event) => {
                            onSelectRuleConfiguration(event.target.value);
                        }}
                    >
                        {availableRuleConfigurations.map((ruleConfiguration) => (
                            <option key={ruleConfiguration.id} value={ruleConfiguration.id}>
                                {ruleConfiguration.name}
                            </option>
                        ))}
                    </select>
                </WrappingSelect>
            </div>
            {showSizeAndSideSelectors ? (
                <>
                    <div className="control-row">
                        <label className="control-label" htmlFor="board-size-select">
                            Board Size
                        </label>
                        <WrappingSelect selectedLabel={`${selectedBoardSize}x${selectedBoardSize}`}>
                            <select
                                id="board-size-select"
                                value={String(selectedBoardSize)}
                                disabled={isDisabled}
                                onChange={(event) => {
                                    onSelectBoardSize(Number.parseInt(event.target.value, 10));
                                }}
                            >
                                {supportedBoardSizes.map((boardSize) => (
                                    <option key={boardSize} value={boardSize}>
                                        {boardSize}x{boardSize}
                                    </option>
                                ))}
                            </select>
                        </WrappingSelect>
                    </div>
                    <div className="control-row">
                        <label className="control-label" htmlFor="starting-side-select">
                            Starting Side
                        </label>
                        <WrappingSelect selectedLabel={selectedStartingSide === "ravens" ? "Ravens" : "Dragons"}>
                            <select
                                id="starting-side-select"
                                value={selectedStartingSide}
                                disabled={isDisabled}
                                onChange={(event) => {
                                    onSelectStartingSide(event.target.value as Side);
                                }}
                            >
                                <option value="ravens">Ravens</option>
                                <option value="dragons">Dragons</option>
                            </select>
                        </WrappingSelect>
                    </div>
                </>
            ) : null}
            {startGameHint}
            {!showSizeAndSideSelectors ? (
                <div className="explicit-captures-control">
                    <label className="checkbox-row">
                        <input
                            type="checkbox"
                            checked={explicitCaptures}
                            disabled={isDisabled}
                            onChange={(event) => {
                                onExplicitCapturesChange(event.target.checked);
                            }}
                        />
                        <span>Explicit captures</span>
                    </label>
                    <span className="capture-help">
                        <button type="button" className="capture-help-button" aria-label="About explicit captures"
                            aria-describedby="explicit-captures-tooltip">?</button>
                        <span id="explicit-captures-tooltip" role="tooltip">
                            Mark captures yourself and press End Turn. Unmarked pieces remain on the board.
                            You may expose any of your pieces to capture; your opponent can capture one or more of them
                            or make a move to decline, then press End Turn.
                        </span>
                    </span>
                </div>
            ) : null}
            <label className="checkbox-row">
                <input
                    type="checkbox"
                    checked={publiclyListed}
                    disabled={isDisabled}
                    onChange={(event) => {
                        onPubliclyListedChange(event.target.checked);
                    }}
                />
                <span>Publicly list game</span>
            </label>
            <button
                id="start-button"
                type="button"
                disabled={startButtonDisabled}
                onClick={() => {
                    onStartGame?.();
                }}
            >
                Start Game
            </button>
        </>
    );
};
