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
    fun serialize(): String =
        buildString {
            appendLine("cardDefinition {")
            appendLine("    name = ${name.serializeString()}")
            appendSuperTypeListAssignment("superTypes", superTypes)
            appendCardTypeListAssignment("types", types)
            appendSubTypeListAssignment("subTypes", subTypes)
            appendManaCostAssignment(manaCost)
            if (power != null) {
                appendLine("    power = $power")
            }
            if (toughness != null) {
                appendLine("    toughness = $toughness")
            }
            append("}")
        }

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
    fun serialize(): String =
        buildString {
            appendLine("val $name = cardDatabase {")
            appendLine("    name = ${name.serializeString()}")
            appendLine("    cardDefinitions = listOf(")
            append(cardsByName.values.joinToString(",\n") { it.serialize().indentBy(8) })
            appendLine()
            appendLine("    )")
            append("}")
        }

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

internal fun String.serializeString(): String =
    buildString {
        append('"')
        for (character in this@serializeString) {
            append(
                when (character) {
                    '\\' -> "\\\\"
                    '"' -> "\\\""
                    '\n' -> "\\n"
                    '\r' -> "\\r"
                    '\t' -> "\\t"
                    else -> character
                }
            )
        }
        append('"')
    }

internal fun String.indentBy(spaces: Int): String {
    val indentation = " ".repeat(spaces)
    return lineSequence().joinToString("\n") { line ->
        if (line.isEmpty()) line else indentation + line
    }
}

private fun StringBuilder.appendSuperTypeListAssignment(name: String, values: List<SuperType>) {
    if (values.isNotEmpty()) {
        appendLine("    $name = ${values.serializeSuperTypeList()}")
    }
}

private fun StringBuilder.appendCardTypeListAssignment(name: String, values: List<CardType>) {
    if (values.isNotEmpty()) {
        appendLine("    $name = ${values.serializeCardTypeList()}")
    }
}

private fun StringBuilder.appendSubTypeListAssignment(name: String, values: List<SubType>) {
    if (values.isNotEmpty()) {
        appendLine("    $name = ${values.serializeSubTypeList()}")
    }
}

private fun StringBuilder.appendManaCostAssignment(values: List<ManaSymbol>?) {
    if (values != null) {
        appendLine("    manaCost = ${values.joinToString(prefix = "listOf(", postfix = ")") { it.name }}")
    }
}

private fun List<SuperType>.serializeSuperTypeList(): String =
    joinToString(prefix = "listOf(", postfix = ")") { it.name }

private fun List<CardType>.serializeCardTypeList(): String =
    joinToString(prefix = "listOf(", postfix = ")") { it.name }

private fun List<SubType>.serializeSubTypeList(): String =
    joinToString(prefix = "listOf(", postfix = ")") { it.name }
