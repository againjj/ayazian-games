package com.ayaziangames.mtg.model

class Game(
    val availableCards: CardDatabase,
    val gameState: GameState,
    val log: List<LoggedGameEntry> = emptyList(),
    val nextGameObjectId: Long = nextAvailableGameObjectId(gameState)
) {
    fun update(
        availableCards: CardDatabase = this.availableCards,
        gameState: GameState = this.gameState,
        log: List<LoggedGameEntry> = this.log,
        nextGameObjectId: Long = this.nextGameObjectId
    ): Game =
        if (
            availableCards === this.availableCards &&
            gameState === this.gameState &&
            log === this.log &&
            nextGameObjectId == this.nextGameObjectId
        ) {
            this
        } else {
            Game(
                availableCards = availableCards,
                gameState = gameState,
                log = log,
                nextGameObjectId = nextGameObjectId
            )
        }

    private companion object {
        fun nextAvailableGameObjectId(gameState: GameState): Long =
            gameState.allGameObjects().maxOfOrNull { it.id.value }?.plus(1) ?: 1
    }
}
