package com.ayaziangames.game.bot

import com.ayaziangames.game.persistence.*
import com.ayaziangames.game.session.*
import com.ayaziangames.game.bot.machine.*
import com.ayaziangames.game.bot.strategy.*
import com.ayaziangames.game.model.*
import com.ayaziangames.game.rules.*


import org.springframework.stereotype.Component
import java.time.Instant

@Component
class BotTurnRunner(
    private val gameCommandService: GameCommandService,
    private val botRegistry: BotRegistry
) {
    fun runBotTurns(
        initial: StoredGame,
        persistAndBroadcast: (StoredGame) -> StoredGame
    ): StoredGame {
        var current = initial

        while (true) {
            val botDefinition = currentBotDefinition(current.session) ?: return current
            val responseSquare = if (current.session.snapshot.phase == Phase.response) {
                current.session.snapshot.pendingMove?.to
            } else if (current.session.explicitCaptures && !GameRules.isManualCapture(current.session.snapshot)) {
                GameRules.exposedLastMoverSquare(current.session.snapshot)
            } else null
            if (responseSquare != null) {
                val nextState = gameCommandService.applyCommand(
                    current,
                    GameCommandRequest(current.session.version, "respond-capture", square = responseSquare),
                    actingUserId = null
                )
                current = persistAndBroadcast(groupBotUndoExchange(current, nextState))
                continue
            }
            val legalMoves = GameRules.getLegalMoves(current.session.snapshot).ifEmpty {
                if (current.session.explicitCaptures && !GameRules.isManualCapture(current.session.snapshot)) {
                    GameRules.getExplicitLegalMoves(current.session.snapshot)
                } else emptyList()
            }
            if (legalMoves.isEmpty()) {
                return current
            }

            val selectedMove = selectLegalMove(current.session.snapshot, legalMoves, botDefinition.strategy)
            val capturedSquares = if (current.session.explicitCaptures && !GameRules.isManualCapture(current.session.snapshot)) {
                GameRules.getExplicitCapturableSquares(current.session.snapshot, selectedMove.origin, selectedMove.destination)
            } else {
                emptyList()
            }
            val nextState = gameCommandService.applyCommand(
                current,
                GameCommandRequest(
                    expectedVersion = current.session.version,
                    type = "move-piece",
                    origin = selectedMove.origin,
                    destination = selectedMove.destination,
                    capturedSquares = capturedSquares
                ),
                actingUserId = null
            )
            current = persistAndBroadcast(groupBotUndoExchange(current, nextState))
        }
    }

    internal fun currentBotDefinition(session: GameSession): BotDefinition? {
        if (session.lifecycle != GameLifecycle.active || session.snapshot.phase !in listOf(Phase.move, Phase.response)) {
            return null
        }

        val activeBotId = when (session.snapshot.activeSide) {
            Side.dragons -> session.dragonsBotId
            Side.ravens -> session.ravensBotId
        } ?: return null

        return botRegistry.requireSupportedDefinition(activeBotId, session.selectedRuleConfigurationId)
    }

    internal fun selectLegalMove(
        snapshot: GameSnapshot,
        legalMoves: List<LegalMove>,
        strategy: GameBotStrategy
    ): LegalMove {
        val selectedMove = try {
            strategy.chooseMove(snapshot, legalMoves)
        } catch (_: RuntimeException) {
            return legalMoves.first()
        }

        return selectedMove.takeIf { it in legalMoves } ?: legalMoves.first()
    }

    internal fun groupBotUndoExchange(previous: StoredGame, updated: StoredGame): StoredGame {
        val previousUndoEntry = previous.undoEntries.lastOrNull() ?: return updated
        val latestUndoEntry = updated.undoEntries.lastOrNull() ?: return updated
        if (previousUndoEntry.kind != UndoEntryKind.humanOnly || latestUndoEntry.kind != UndoEntryKind.botOnly) {
            return updated
        }

        val groupedEntry = previousUndoEntry.copy(kind = UndoEntryKind.humanPlusBot)
        return rebuildStoredGame(
            session = updated.session,
            undoEntries = updated.undoEntries.dropLast(2) + groupedEntry,
            lastAccessedAt = updated.lastAccessedAt
        )
    }

    private fun rebuildStoredGame(
        session: GameSession,
        undoEntries: List<UndoEntry>,
        lastAccessedAt: Instant
    ): StoredGame = GameSessionFactory.createStoredGame(
        gameId = session.id,
        snapshot = session.snapshot,
        undoEntries = undoEntries,
        version = session.version,
        createdAt = session.createdAt,
        updatedAt = session.updatedAt,
        lastAccessedAt = lastAccessedAt,
        lifecycle = session.lifecycle,
        selectedRuleConfigurationId = session.selectedRuleConfigurationId,
        selectedStartingSide = session.selectedStartingSide,
        selectedBoardSize = session.selectedBoardSize,
        explicitCaptures = session.explicitCaptures,
        dragonsPlayerUserId = session.dragonsPlayerUserId,
        ravensPlayerUserId = session.ravensPlayerUserId,
        dragonsBotId = session.dragonsBotId,
        ravensBotId = session.ravensBotId,
        createdByUserId = session.createdByUserId
    )
}
