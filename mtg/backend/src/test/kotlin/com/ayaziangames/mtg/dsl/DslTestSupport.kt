package com.ayaziangames.mtg.dsl

import com.ayaziangames.mtg.model.BEGINNING
import com.ayaziangames.mtg.model.DRAW_STEP
import com.ayaziangames.mtg.model.Forest
import com.ayaziangames.mtg.model.GamePhase
import com.ayaziangames.mtg.model.GameStep
import com.ayaziangames.mtg.model.Land

internal fun forestCardDatabase() = cardDatabase {
    name = "cards"
    cardDefinitions = listOf(
        cardDefinition {
            name = "Forest"
            types = listOf(Land)
            subTypes = listOf(Forest)
        }
    )
}

internal fun GameStateBuilder.minimalPlayer(): com.ayaziangames.mtg.model.PlayerState =
    player {
        deck = listOf(card("Forest"))
        library = listOf(deckCard(0))
        life = 20
    }

internal fun buildMinimalGame(phase: GamePhase, step: GameStep?) {
    game {
        availableCards = forestCardDatabase()
        state = gameState {
            players = listOf(minimalPlayer())
            activePlayer = 0
            this.phase = phase
            this.step = step
        }
    }
}

internal fun gameWithSinglePlayer(
    activePlayer: Int = 0,
    init: @MtgDsl PlayerStateBuilder.() -> Unit
) {
    game {
        availableCards = forestCardDatabase()
        state = gameState {
            players = listOf(player(init))
            this.activePlayer = activePlayer
            phase = BEGINNING
            step = DRAW_STEP
        }
    }
}
