package com.ayaziangames.mtg.model

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertNotSame
import kotlin.test.assertSame

class CardDatabaseUpdateTest {
    @Test
    fun serializesCardDefinitionTypesAsDslValues() {
        val definition = CardDefinition(
            name = "Forest",
            superTypes = listOf(Basic),
            types = listOf(Land),
            subTypes = listOf(Forest)
        )

        assertEquals(
            """
            cardDefinition {
                name = "Forest"
                superTypes = listOf(Basic)
                types = listOf(Land)
                subTypes = listOf(Forest)
            }
            """.trimIndent(),
            definition.serialize()
        )
    }

    @Test
    fun serializesEmptyManaCostAsExplicitDslValue() {
        val definition = CardDefinition(
            name = "Free Bear",
            types = listOf(Creature),
            subTypes = listOf(Bear),
            manaCost = emptyList(),
            power = 2,
            toughness = 2
        )

        assertEquals(
            """
            cardDefinition {
                name = "Free Bear"
                types = listOf(Creature)
                subTypes = listOf(Bear)
                manaCost = listOf()
                power = 2
                toughness = 2
            }
            """.trimIndent(),
            definition.serialize()
        )
    }

    @Test
    fun cardTypesExposeTheirSubTypeInterface() {
        assertEquals(ArtifactSubType::class, Artifact.subTypeType)
        assertEquals(CreatureSubType::class, Creature.subTypeType)
        assertEquals(EnchantmentSubType::class, Enchantment.subTypeType)
        assertEquals(InstantSubType::class, Instant.subTypeType)
        assertEquals(LandSubType::class, Land.subTypeType)
        assertEquals(PlaneswalkerSubType::class, Planeswalker.subTypeType)
        assertEquals(SorcerySubType::class, Sorcery.subTypeType)
        assertIs<BasicLandType>(Plains)
        assertIs<BasicLandType>(Island)
        assertIs<BasicLandType>(Swamp)
        assertIs<BasicLandType>(Mountain)
        assertIs<BasicLandType>(Forest)
        assertIs<LandSubType>(Forest)
        assertIs<InstantSubType>(Adventure)
        assertIs<SorcerySubType>(Adventure)
    }

    @Test
    fun updateReturnsSameCardDefinitionWhenFieldsAreUnchanged() {
        val definition = CardDefinition(
            name = "Grizzly Bears",
            superTypes = listOf(Basic),
            types = listOf(Creature),
            subTypes = listOf(Bear),
            manaCost = listOf(ManaSymbol.M1, ManaSymbol.G),
            power = 2,
            toughness = 2
        )

        assertSame(definition, definition.update())
    }

    @Test
    fun updateReturnsNewCardDefinitionWhenFieldsChange() {
        val definition = CardDefinition(name = "Forest")

        val updated = definition.update(types = listOf(Land))

        assertNotSame(definition, updated)
        assertEquals(listOf(Land), updated.types)
    }

    @Test
    fun updateReturnsSameCardDatabaseWhenMapIsUnchanged() {
        val definition = CardDefinition(name = "Forest")
        val database = CardDatabase(
            name = "cards",
            cardsByName = mapOf(definition.name to definition)
        )

        assertSame(database, database.update())
    }

    @Test
    fun updateReturnsNewCardDatabaseWhenMapChanges() {
        val forest = CardDefinition(name = "Forest")
        val mountain = CardDefinition(name = "Mountain")
        val database = CardDatabase(
            name = "cards",
            cardsByName = mapOf(forest.name to forest)
        )

        val updated = database.update(cardsByName = mapOf(mountain.name to mountain))

        assertNotSame(database, updated)
        assertSame(mountain, updated.cardNamed("Mountain"))
    }
}
