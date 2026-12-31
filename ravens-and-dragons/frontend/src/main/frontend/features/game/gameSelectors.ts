import { createSelector } from "@reduxjs/toolkit";

import type { RavensAndDragonsHostState } from "../../frontend-state.js";
import { botResponseStatus, pendingResponseMessage } from "../../capture-copy.js";
import {
    applyProvisionalMove,
    getCapturableSquares,
    getAutoCapturedSquaresInSherwood,
    getTargetableSquares,
    normalizeSelectedSquare,
    sideOwnsPiece
} from "../../game-rules-client.js";
import type { BotSummary, RuleConfigurationSummary, Side } from "../../game-types.js";
import { getGameOverStatusText, getLatestGameOverTurn } from "../../move-history.js";
import { selectCurrentUser, selectIsAuthenticated } from "../host/hostAuthSelectors.js";

const emptyRuleConfigurations: RuleConfigurationSummary[] = [];
const emptyBots: BotSummary[] = [];
const emptySquares: string[] = [];

export const selectGameState = (state: RavensAndDragonsHostState) => state.game;
export const selectGameView = (state: RavensAndDragonsHostState) => state.game.view;
export const selectCurrentGameId = (state: RavensAndDragonsHostState) => state.game.currentGameId;
export const selectSnapshot = (state: RavensAndDragonsHostState) => state.game.session?.snapshot ?? null;
export const selectLifecycle = (state: RavensAndDragonsHostState) => state.game.session?.lifecycle ?? null;
export const selectViewerRole = (state: RavensAndDragonsHostState) => state.game.viewerRole ?? "anonymous";
export const selectDragonsPlayer = (state: RavensAndDragonsHostState) => state.game.dragonsPlayer;
export const selectRavensPlayer = (state: RavensAndDragonsHostState) => state.game.ravensPlayer;
export const selectDragonsBot = (state: RavensAndDragonsHostState) => state.game.dragonsBot;
export const selectRavensBot = (state: RavensAndDragonsHostState) => state.game.ravensBot;
export const selectAvailableBots = (state: RavensAndDragonsHostState) => state.game.availableBots ?? emptyBots;
const selectPendingBotAssignment = (state: RavensAndDragonsHostState) => state.game.pendingBotAssignment;
const selectDragonsPlayerUserId = (state: RavensAndDragonsHostState) => state.game.session?.dragonsPlayerUserId ?? null;
const selectRavensPlayerUserId = (state: RavensAndDragonsHostState) => state.game.session?.ravensPlayerUserId ?? null;
const selectDragonsBotId = (state: RavensAndDragonsHostState) => state.game.session?.dragonsBotId ?? null;
const selectRavensBotId = (state: RavensAndDragonsHostState) => state.game.session?.ravensBotId ?? null;
export const selectCanUndo = (state: RavensAndDragonsHostState) => state.game.session?.canUndo ?? false;
export const selectUndoOwnerSide = (state: RavensAndDragonsHostState) => state.game.session?.undoOwnerSide ?? null;
export const selectSelectedSquare = (state: RavensAndDragonsHostState) => state.ui.selectedSquare;
const selectResponseCapturedSquares = (state: RavensAndDragonsHostState) => state.ui.responseCapturedSquares;
export const selectProvisionalTurn = (state: RavensAndDragonsHostState) => state.ui.provisionalTurn ?? null;
const selectDismissedPendingResponseVersion = (state: RavensAndDragonsHostState) =>
    state.ui.dismissedPendingResponseVersion ?? null;
const selectDismissedDeclineVersion = (state: RavensAndDragonsHostState) => state.ui.dismissedDeclineVersion ?? null;
const selectShownDeclineVersion = (state: RavensAndDragonsHostState) => state.ui.shownDeclineVersion ?? null;
const selectSessionVersion = (state: RavensAndDragonsHostState) => state.game.session?.version ?? null;
export const selectExplicitCaptures = (state: RavensAndDragonsHostState) => state.game.session?.explicitCaptures ?? false;
export const selectIsSubmitting = (state: RavensAndDragonsHostState) => state.game.isSubmitting;
export const selectIsLoadingGame = (state: RavensAndDragonsHostState) => state.game.loadState === "loading";
export const selectConnectionState = (state: RavensAndDragonsHostState) => state.game.connectionState;
export const selectFeedbackMessage = (state: RavensAndDragonsHostState) => state.game.feedbackMessage;
const selectAvailableRuleConfigurations = (state: RavensAndDragonsHostState) =>
    state.game.session?.availableRuleConfigurations ?? emptyRuleConfigurations;
const selectSelectedRuleConfigurationId = (state: RavensAndDragonsHostState) =>
    state.game.session?.selectedRuleConfigurationId ?? null;
export const selectCurrentRuleConfiguration = createSelector(
    selectAvailableRuleConfigurations,
    selectSelectedRuleConfigurationId,
    (ruleConfigurations, selectedRuleConfigurationId) =>
        ruleConfigurations.find((ruleConfiguration) => ruleConfiguration.id === selectedRuleConfigurationId) ?? null
);
export const selectUsesProvisionalTurn = createSelector(
    selectExplicitCaptures,
    selectCurrentRuleConfiguration,
    (explicitCaptures, ruleConfiguration) => explicitCaptures || ruleConfiguration?.hasManualCapture === true
);

export const selectViewerOwnsASeat = createSelector(
    selectViewerRole,
    (viewerRole) => viewerRole === "dragons" || viewerRole === "ravens"
);

export const selectCurrentUserOwnsBothSeats = createSelector(
    selectCurrentUser,
    selectDragonsPlayer,
    selectRavensPlayer,
    (currentUser, dragonsPlayer, ravensPlayer) =>
        !!currentUser &&
        dragonsPlayer?.id === currentUser.id &&
        ravensPlayer?.id === currentUser.id
);

export const selectHasBotSeat = createSelector(
    selectSnapshot,
    selectDragonsBotId,
    selectRavensBotId,
    (snapshot, dragonsBotId, ravensBotId) => !!snapshot && (dragonsBotId != null || ravensBotId != null)
);

const resolveBotSummary = (
    explicitBot: BotSummary | null,
    botId: string | null,
    pendingAssignment: { side: Side; botId: string } | null,
    side: Side,
    availableBots: BotSummary[]
): BotSummary | null => {
    if (explicitBot) {
        return explicitBot;
    }

    const resolvedBotId = pendingAssignment?.side === side ? pendingAssignment.botId : botId;
    if (!resolvedBotId) {
        return null;
    }

    return availableBots.find((bot) => bot.id === resolvedBotId) ?? { id: resolvedBotId, displayName: resolvedBotId };
};

const resolveBotAssignmentTargetSide = (
    currentUserId: string | null,
    dragonsPlayerUserId: string | null,
    ravensPlayerUserId: string | null
): Side | null => {
    if (!currentUserId) {
        return null;
    }
    if (dragonsPlayerUserId === currentUserId && ravensPlayerUserId == null) {
        return "ravens";
    }
    if (ravensPlayerUserId === currentUserId && dragonsPlayerUserId == null) {
        return "dragons";
    }
    return null;
};

export const selectResolvedDragonsBot = createSelector(
    selectDragonsBot,
    selectDragonsBotId,
    selectPendingBotAssignment,
    selectAvailableBots,
    (dragonsBot, dragonsBotId, pendingBotAssignment, availableBots) =>
        resolveBotSummary(dragonsBot, dragonsBotId, pendingBotAssignment, "dragons", availableBots)
);

export const selectResolvedRavensBot = createSelector(
    selectRavensBot,
    selectRavensBotId,
    selectPendingBotAssignment,
    selectAvailableBots,
    (ravensBot, ravensBotId, pendingBotAssignment, availableBots) =>
        resolveBotSummary(ravensBot, ravensBotId, pendingBotAssignment, "ravens", availableBots)
);

export const selectCanViewerAct = createSelector(
    selectSnapshot,
    selectViewerRole,
    selectViewerOwnsASeat,
    selectCurrentUserOwnsBothSeats,
    (snapshot, viewerRole, viewerOwnsASeat, currentUserOwnsBothSeats) => {
        if (!snapshot || !viewerOwnsASeat) {
            return false;
        }

        if (snapshot.phase === "none") {
            return true;
        }

        if (currentUserOwnsBothSeats) {
            return true;
        }

        return viewerRole === snapshot.activeSide;
    }
);

export const selectHasPendingLocalTurn = createSelector(
    selectProvisionalTurn,
    selectResponseCapturedSquares,
    (provisionalTurn, responseCapturedSquares) => provisionalTurn != null || responseCapturedSquares.length > 0
);

export const selectCanViewerUndo = createSelector(
    selectHasPendingLocalTurn,
    selectCanUndo,
    selectUndoOwnerSide,
    selectViewerRole,
    selectCurrentUserOwnsBothSeats,
    (hasPendingLocalTurn, canUndo, undoOwnerSide, viewerRole, currentUserOwnsBothSeats) =>
        hasPendingLocalTurn ||
        (canUndo && (currentUserOwnsBothSeats || (undoOwnerSide != null && viewerRole === undoOwnerSide)))
);

export const selectCanClaimDragons = createSelector(
    selectIsAuthenticated,
    selectCurrentUser,
    selectDragonsPlayer,
    selectDragonsBotId,
    (isAuthenticated, currentUser, dragonsPlayer, dragonsBotId) =>
        isAuthenticated &&
        !!currentUser &&
        dragonsPlayer == null &&
        dragonsBotId == null
);

export const selectCanClaimRavens = createSelector(
    selectIsAuthenticated,
    selectCurrentUser,
    selectRavensPlayer,
    selectRavensBotId,
    (isAuthenticated, currentUser, ravensPlayer, ravensBotId) =>
        isAuthenticated &&
        !!currentUser &&
        ravensPlayer == null &&
        ravensBotId == null
);

export const selectIsBotAssignmentSupported = createSelector(
    selectSelectedRuleConfigurationId,
    selectAvailableBots,
    (selectedRuleConfigurationId, availableBots) =>
        selectedRuleConfigurationId != null && availableBots.length > 0
);

export const selectBotAssignmentTargetSide = createSelector(
    selectCurrentUser,
    selectDragonsPlayerUserId,
    selectRavensPlayerUserId,
    (currentUser, dragonsPlayerUserId, ravensPlayerUserId): Side | null =>
        resolveBotAssignmentTargetSide(currentUser?.id ?? null, dragonsPlayerUserId, ravensPlayerUserId)
);

export const selectIsFinishedGame = createSelector(
    selectSnapshot,
    selectLifecycle,
    (snapshot, lifecycle) => snapshot?.phase === "none" && lifecycle === "finished"
);

export const selectCanAssignBotOpponent = createSelector(
    selectIsAuthenticated,
    selectCurrentUserOwnsBothSeats,
    selectIsFinishedGame,
    selectSnapshot,
    selectDragonsBotId,
    selectRavensBotId,
    selectIsBotAssignmentSupported,
    selectBotAssignmentTargetSide,
    (
        isAuthenticated,
        currentUserOwnsBothSeats,
        isFinishedGame,
        snapshot,
        dragonsBotId,
        ravensBotId,
        isBotAssignmentSupported,
        botAssignmentTargetSide
    ) =>
        isAuthenticated &&
        !currentUserOwnsBothSeats &&
        !isFinishedGame &&
        snapshot != null &&
        dragonsBotId == null &&
        ravensBotId == null &&
        isBotAssignmentSupported &&
        botAssignmentTargetSide != null
);

export const selectBotAssignmentModel = createSelector(
    selectAvailableBots,
    selectBotAssignmentTargetSide,
    selectCanAssignBotOpponent,
    selectIsBotAssignmentSupported,
    selectResolvedDragonsBot,
    selectResolvedRavensBot,
    (availableBots, targetSide, canAssign, isSupported, dragonsBot, ravensBot) => ({
        availableBots,
        targetSide,
        canAssign,
        isSupported,
        dragonsBot,
        ravensBot
    })
);

const selectActiveBotName = createSelector(
    selectSnapshot,
    selectResolvedDragonsBot,
    selectResolvedRavensBot,
    (snapshot, dragonsBot, ravensBot): string | null => {
        if (!snapshot) {
            return null;
        }

        if (snapshot.activeSide === "dragons" && dragonsBot != null) {
            return dragonsBot.displayName;
        }

        if (snapshot.activeSide === "ravens" && ravensBot != null) {
            return ravensBot.displayName;
        }

        return null;
    }
);

export const selectDisplayedSnapshot = createSelector(
    selectSnapshot,
    selectUsesProvisionalTurn,
    selectProvisionalTurn,
    (snapshot, usesProvisionalTurn, provisionalTurn) =>
        snapshot && usesProvisionalTurn && provisionalTurn
            ? applyProvisionalMove(snapshot, provisionalTurn.origin, provisionalTurn.destination)
            : snapshot
);

export const selectResponseCaptureSquares = createSelector(
    selectSnapshot,
    selectExplicitCaptures,
    (snapshot, explicitCaptures) => {
        if (!snapshot || !explicitCaptures || snapshot.ruleConfigurationId === "free-play") return emptySquares;
        const proposed = snapshot.phase === "response"
            ? snapshot.pendingMove
            : snapshot.phase === "move" ? snapshot.turns[snapshot.turns.length - 1] : null;
        if (proposed?.type !== "move" || !proposed.to || proposed.captureResponse || !snapshot.board[proposed.to] ||
            (snapshot.phase === "move" && (proposed.capturedSquares?.length ?? 0) > 0)) return emptySquares;
        if (sideOwnsPiece(snapshot.activeSide, snapshot.board[proposed.to])) return emptySquares;
        return getAutoCapturedSquaresInSherwood(snapshot.board, snapshot.activeSide, snapshot);
    }
);

export const selectSelectedResponseCaptures = createSelector(
    selectResponseCapturedSquares,
    selectResponseCaptureSquares,
    (selected, legal) => selected.filter((square) => legal.includes(square))
);

export const selectMarkedCaptureSquares = createSelector(
    selectSnapshot,
    selectProvisionalTurn,
    selectCurrentUserOwnsBothSeats,
    selectDismissedPendingResponseVersion,
    selectSessionVersion,
    selectSelectedResponseCaptures,
    (snapshot, provisionalTurn, ownsBothSeats, dismissedVersion, sessionVersion, responseSquares) => {
        if (responseSquares.length > 0) return responseSquares;
        if (snapshot?.phase === "response") {
            return ownsBothSeats && dismissedVersion === sessionVersion
                ? emptySquares
                : snapshot.pendingMove?.capturedSquares ?? emptySquares;
        }
        return provisionalTurn?.capturedSquares ?? emptySquares;
    }
);

export const selectPendingResponsePopup = createSelector(
    selectSnapshot,
    selectDismissedPendingResponseVersion,
    selectSessionVersion,
    (snapshot, dismissedVersion, version) =>
        snapshot?.phase === "response" && version != null && dismissedVersion !== version
);

export const selectDeclinePopup = createSelector(
    selectShownDeclineVersion,
    selectDismissedDeclineVersion,
    selectSessionVersion,
    (shownVersion, dismissedVersion, version) =>
        version != null && shownVersion === version && dismissedVersion !== version
);

export const selectCapturableSquares = createSelector(
    selectSnapshot,
    selectDisplayedSnapshot,
    selectCurrentRuleConfiguration,
    selectUsesProvisionalTurn,
    selectProvisionalTurn,
    selectResponseCaptureSquares,
    (snapshot, displayedSnapshot, ruleConfiguration, usesProvisionalTurn, provisionalTurn, responseSquares) => {
        if (!snapshot || !displayedSnapshot) {
            return emptySquares;
        }
        if (usesProvisionalTurn && provisionalTurn) {
            return ruleConfiguration?.hasManualCapture
                ? getCapturableSquares(displayedSnapshot)
                : getAutoCapturedSquaresInSherwood(displayedSnapshot.board, displayedSnapshot.activeSide, displayedSnapshot);
        }
        return snapshot.phase === "capture" ? getCapturableSquares(snapshot) : responseSquares;
    }
);

export const selectTargetableSquares = createSelector(
    selectSnapshot,
    selectSelectedSquare,
    selectUsesProvisionalTurn,
    selectProvisionalTurn,
    selectExplicitCaptures,
    (snapshot, selectedSquare, usesProvisionalTurn, provisionalTurn, explicitCaptures) => {
        if (!snapshot) {
            return emptySquares;
        }

        const playSnapshot = snapshot.phase === "response"
            ? { ...snapshot, phase: "move" as const, pendingMove: null }
            : snapshot;
        if (usesProvisionalTurn && provisionalTurn) {
            if (selectedSquare !== provisionalTurn.destination) {
                return emptySquares;
            }
            return [
                provisionalTurn.origin,
                ...getTargetableSquares(playSnapshot, provisionalTurn.origin, explicitCaptures)
            ];
        }

        return getTargetableSquares(
            playSnapshot, normalizeSelectedSquare(playSnapshot, selectedSquare), explicitCaptures
        );
    }
);

export const selectCanCompleteTurn = createSelector(
    selectUsesProvisionalTurn,
    selectProvisionalTurn,
    selectCanViewerAct,
    selectIsSubmitting,
    selectSelectedResponseCaptures,
    (usesProvisionalTurn, provisionalTurn, canViewerAct, isSubmitting, responseSquares) => {
        if (!canViewerAct || isSubmitting) {
            return false;
        }
        if (responseSquares.length > 0) return true;
        return usesProvisionalTurn && provisionalTurn != null;
    }
);

export const selectStatusText = createSelector(
    selectGameState,
    selectSnapshot,
    selectIsFinishedGame,
    selectViewerOwnsASeat,
    selectActiveBotName,
    selectCanViewerAct,
    (gameState, snapshot, isFinishedGame, viewerOwnsASeat, activeBotName, canViewerAct) => {
        if (gameState.feedbackMessage) {
            return gameState.feedbackMessage;
        }

        if (!snapshot) {
            if (gameState.loadState === "error") {
                return "Unable to load game.";
            }

            return gameState.connectionState === "reconnecting"
                ? "Connection lost. Use an action or reload the page to reconnect."
                : "Loading game...";
        }

        if (snapshot.phase === "none") {
            if (isFinishedGame) {
                const gameOverTurn = getLatestGameOverTurn(snapshot.turns);
                return gameOverTurn ? getGameOverStatusText(gameOverTurn.outcome) : "This game is finished. Go back to the lobby to create a new game.";
            }

            return viewerOwnsASeat
                ? "No game in progress. Select a play style and start the game."
                : "No game in progress. Claim a side or wait for someone else to start the game.";
        }

        if (snapshot.phase === "capture") {
            return `${snapshot.activeSide === "dragons" ? "Dragons" : "Ravens"} moved. Capture pieces, or skip the remaining captures.`;
        }

        if (snapshot.phase === "response") {
            const pendingCaptureCount = snapshot.pendingMove?.capturedSquares?.length ?? 0;
            if (activeBotName) return botResponseStatus(activeBotName, pendingCaptureCount);
            return canViewerAct
                ? "Mark exposed pieces for capture or make a move to decline, then press End Turn."
                : pendingResponseMessage(pendingCaptureCount);
        }

        if (activeBotName) {
            return `${activeBotName} is thinking...`;
        }

        const moverLabel = snapshot.activeSide === "dragons"
            ? gameState.dragonsPlayer?.displayName ?? "Dragons"
            : gameState.ravensPlayer?.displayName ?? "Ravens";
        return `${moverLabel} to move.`;
    }
);
