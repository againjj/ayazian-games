package com.ayaziangames.mtg.model

enum class ManaSymbol {
    W,
    U,
    B,
    R,
    G,
    C,
    M1,
    M2,
    M3,
    M4,
    M5,
    M6,
    M7,
    M8,
    M9,
    X,
    WU,
    WB,
    UB,
    UR,
    BR,
    BG,
    RG,
    RW,
    GW,
    GU,
    W2,
    U2,
    B2,
    R2,
    G2,
    CW,
    CU,
    CB,
    CR,
    CG,
    WP,
    UP,
    BP,
    RP,
    GP,
    WUP,
    WBP,
    UBP,
    URP,
    BRP,
    BGP,
    RGP,
    RWP,
    GWP,
    GUP,
    S
}

class Card(
    val definition: CardDefinition,
    override val id: GameObjectId = GameObjectIds.next()
) : GameObject {
    val name: String
        get() = definition.name
    val superTypes: List<SuperType>
        get() = definition.superTypes
    val types: List<CardType>
        get() = definition.types
    val subTypes: List<SubType>
        get() = definition.subTypes
    val manaCost: List<ManaSymbol>?
        get() = definition.manaCost
    val power: Int?
        get() = definition.power
    val toughness: Int?
        get() = definition.toughness

    fun update(
        definition: CardDefinition = this.definition,
        id: GameObjectId = this.id
    ): Card =
        if (definition === this.definition && id == this.id) {
            this
        } else {
            Card(definition, id)
        }

    override fun equals(other: Any?): Boolean =
        other is Card && id == other.id

    override fun hashCode(): Int = id.hashCode()
}
