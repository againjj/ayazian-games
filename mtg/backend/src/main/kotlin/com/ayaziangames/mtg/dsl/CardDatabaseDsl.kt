package com.ayaziangames.mtg.dsl

import com.ayaziangames.mtg.model.CardDatabase
import com.ayaziangames.mtg.model.CardDefinition
import com.ayaziangames.mtg.model.CardType
import com.ayaziangames.mtg.model.ManaSymbol
import com.ayaziangames.mtg.model.SubType
import com.ayaziangames.mtg.model.SuperType

@MtgDsl
class CardDatabaseBuilder internal constructor() {
    private val assignedName = SingleAssignment<String?>("name", null)
    private val assignedCardDefinitions = SingleAssignment<List<CardDefinition>?>("cardDefinitions", null)

    var name: String?
        get() = assignedName.value
        set(value) = assignedName.set(value)
    var cardDefinitions: List<CardDefinition>
        get() = requireNotNull(assignedCardDefinitions.value) { "Card database requires cardDefinitions." }
        set(value) = assignedCardDefinitions.set(value)

    internal fun build(): CardDatabase {
        val builtCardDefinitions = cardDefinitions
        val duplicates = builtCardDefinitions.groupingBy { it.name }.eachCount().filterValues { it > 1 }.keys
        require(duplicates.isEmpty()) {
            "Duplicate card definitions: ${duplicates.joinToString()}."
        }
        val builtName = requireNotNull(name) { "Card database requires a name." }
        require(builtName.isNotEmpty()) { "Card database name cannot be empty." }
        return CardDatabase(
            name = builtName,
            cardsByName = builtCardDefinitions.associateBy { it.name }
        )
    }
}

@MtgDsl
class CardDefinitionBuilder internal constructor() {
    private val assignedName = SingleAssignment<String?>("name", null)
    private val assignedSuperTypes = SingleAssignment("superTypes", emptyList<SuperType>())
    private val assignedTypes = SingleAssignment("types", emptyList<CardType>())
    private val assignedSubTypes = SingleAssignment("subTypes", emptyList<SubType>())
    private val assignedManaCost = SingleAssignment<List<ManaSymbol>?>("manaCost", null)
    private val assignedPower = SingleAssignment<Int?>("power", null)
    private val assignedToughness = SingleAssignment<Int?>("toughness", null)

    var name: String?
        get() = assignedName.value
        set(value) = assignedName.set(value)
    var superTypes: List<SuperType>
        get() = assignedSuperTypes.value
        set(value) = assignedSuperTypes.set(value)
    var types: List<CardType>
        get() = assignedTypes.value
        set(value) = assignedTypes.set(value)
    var subTypes: List<SubType>
        get() = assignedSubTypes.value
        set(value) = assignedSubTypes.set(value)
    var manaCost: List<ManaSymbol>?
        get() = assignedManaCost.value
        set(value) = assignedManaCost.set(value)
    var power: Int?
        get() = assignedPower.value
        set(value) = assignedPower.set(value)
    var toughness: Int?
        get() = assignedToughness.value
        set(value) = assignedToughness.set(value)

    internal fun build(): CardDefinition {
        require((power == null) == (toughness == null)) {
            "Card definition must specify both power and toughness, or neither."
        }
        val builtName = requireNotNull(name) { "Card definition requires a name." }
        require(builtName.isNotEmpty()) { "Card definition name cannot be empty." }
        val builtTypes = types
        require(builtTypes.isNotEmpty()) { "Card definition requires at least one type." }
        val invalidSubTypes = subTypes.filterNot { subType ->
            builtTypes.any { type -> type.subTypeType.isInstance(subType) }
        }
        require(invalidSubTypes.isEmpty()) {
            "Card definition subTypes are not valid for its types: ${invalidSubTypes.joinToString { it.name }}."
        }
        return CardDefinition(
            name = builtName,
            superTypes = superTypes.toList(),
            types = builtTypes.toList(),
            subTypes = subTypes.toList(),
            manaCost = manaCost?.toList(),
            power = power,
            toughness = toughness
        )
    }
}

fun cardDatabase(init: @MtgDsl CardDatabaseBuilder.() -> Unit): CardDatabase =
    CardDatabaseBuilder().apply(init).build()

fun cardDefinition(init: @MtgDsl CardDefinitionBuilder.() -> Unit): CardDefinition =
    CardDefinitionBuilder().apply(init).build()
