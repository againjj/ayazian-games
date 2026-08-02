package com.ayaziangames.mtg.model

sealed interface SuperType {
    val name: String
}

data object Basic : SuperType {
    override val name: String = "Basic"
}

data object Legendary : SuperType {
    override val name: String = "Legendary"
}

data object Snow : SuperType {
    override val name: String = "Snow"
}
