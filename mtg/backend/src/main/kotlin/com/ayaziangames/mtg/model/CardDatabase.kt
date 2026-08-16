package com.ayaziangames.mtg.model

class CardDefinition(
    val name: String,
    val superTypes: List<SuperType> = emptyList(),
    val types: List<CardType> = emptyList(),
    val subTypes: List<SubType> = emptyList(),
    val manaCost: List<ManaSymbol>? = null,
    val power: Int? = null,
    val toughness: Int? = null
) {
    fun update(
        name: String = this.name,
        superTypes: List<SuperType> = this.superTypes,
        types: List<CardType> = this.types,
        subTypes: List<SubType> = this.subTypes,
        manaCost: List<ManaSymbol>? = this.manaCost,
        power: Int? = this.power,
        toughness: Int? = this.toughness
    ): CardDefinition =
        if (
            name === this.name &&
            superTypes === this.superTypes &&
            types === this.types &&
            subTypes === this.subTypes &&
            manaCost === this.manaCost &&
            power == this.power &&
            toughness == this.toughness
        ) {
            this
        } else {
            CardDefinition(
                name = name,
                superTypes = superTypes,
                types = types,
                subTypes = subTypes,
                manaCost = manaCost,
                power = power,
                toughness = toughness
            )
        }
}

class CardDatabase(
    val name: String,
    val cardsByName: Map<String, CardDefinition>
) {
    fun cardNamed(name: String): CardDefinition =
        cardsByName[name] ?: error("Unknown card definition: $name.")

    fun update(
        name: String = this.name,
        cardsByName: Map<String, CardDefinition> = this.cardsByName
    ): CardDatabase =
        if (
            name === this.name &&
            cardsByName === this.cardsByName
        ) {
            this
        } else {
            CardDatabase(
                name = name,
                cardsByName = cardsByName
            )
        }
}
