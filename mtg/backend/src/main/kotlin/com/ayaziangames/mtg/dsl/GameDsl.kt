package com.ayaziangames.mtg.dsl

import com.ayaziangames.mtg.model.CardDatabase
import com.ayaziangames.mtg.model.Game
import com.ayaziangames.mtg.model.GameState
import com.ayaziangames.mtg.model.LoggedGameEntry

@MtgDsl
class GameBuilder internal constructor() {
    private val assignedAvailableCards = SingleAssignment<CardDatabase?>("availableCards", null)
    private val assignedState = SingleAssignment<GameState?>("state", null)
    private val assignedLog = SingleAssignment("log", emptyList<LoggedGameEntry>())

    var availableCards: CardDatabase?
        get() = assignedAvailableCards.value
        set(value) = assignedAvailableCards.set(value)
    var state: GameState?
        get() = assignedState.value
        set(value) = assignedState.set(value)
    var log: List<LoggedGameEntry>
        get() = assignedLog.value
        set(value) = assignedLog.set(value)

    internal fun build(): Game =
        Game(
            availableCards = requireNotNull(availableCards) { "Game requires availableCards." },
            gameState = requireNotNull(state) { "Game requires state." },
            log = log.toList()
        )
}

fun game(init: @MtgDsl GameBuilder.() -> Unit): Game =
    GameBuilder().apply(init).build()

fun GameBuilder.gameState(init: @MtgDsl GameStateBuilder.() -> Unit): GameState =
    GameStateBuilder(
        availableCards = requireNotNull(availableCards) { "Game requires availableCards before state." }
    ).apply(init).build()
