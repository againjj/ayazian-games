package com.ayaziangames.mtg.model

@JvmInline
value class GameObjectId(val value: Long)

internal object GameObjectIds {
    private var nextValue = 1L

    fun next(): GameObjectId = GameObjectId(nextValue++)
}

sealed interface GameObject {
    val id: GameObjectId
}

data class PlayerReference(val id: GameObjectId)

data class CardReference(val id: GameObjectId)

data class SpellReference(val id: GameObjectId)

data class PermanentReference(val id: GameObjectId)
