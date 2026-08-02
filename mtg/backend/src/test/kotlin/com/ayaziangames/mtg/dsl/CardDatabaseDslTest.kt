package com.ayaziangames.mtg.dsl

import com.ayaziangames.mtg.model.Aura
import com.ayaziangames.mtg.model.Basic
import com.ayaziangames.mtg.model.Bear
import com.ayaziangames.mtg.model.Creature
import com.ayaziangames.mtg.model.Forest
import com.ayaziangames.mtg.model.Island
import com.ayaziangames.mtg.model.Land
import com.ayaziangames.mtg.model.Legendary
import com.ayaziangames.mtg.model.ManaSymbol
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

class CardDatabaseDslTest {
    @Test
    fun buildsCardDefinitionsWithAllConfiguredFields() {
        val cards = cardDatabase {
            name = "cards"
            cardDefinitions = listOf(
                cardDefinition {
                    name = "Grizzly Bears"
                    types = listOf(Creature)
                    subTypes = listOf(Bear)
                    manaCost = listOf(ManaSymbol.M1, ManaSymbol.G)
                    power = 2
                    toughness = 2
                },
                cardDefinition {
                    name = "Forest"
                    superTypes = listOf(Basic)
                    types = listOf(Land)
                    subTypes = listOf(Forest)
                }
            )
        }

        val bears = cards.cardNamed("Grizzly Bears")
        assertEquals("cards", cards.name)
        assertEquals("Grizzly Bears", bears.name)
        assertEquals(emptyList(), bears.superTypes)
        assertEquals(listOf(Creature), bears.types)
        assertEquals(listOf(Bear), bears.subTypes)
        assertEquals(listOf(ManaSymbol.M1, ManaSymbol.G), bears.manaCost)
        assertEquals(2, bears.power)
        assertEquals(2, bears.toughness)

        val forest = cards.cardNamed("Forest")
        assertEquals("Forest", forest.name)
        assertEquals(listOf(Basic), forest.superTypes)
        assertEquals(listOf(Land), forest.types)
        assertEquals(listOf(Forest), forest.subTypes)
        assertEquals(emptyList(), forest.manaCost)
        assertEquals(null, forest.power)
        assertEquals(null, forest.toughness)
    }

    @Test
    fun rejectsDuplicateCardDefinitions() {
        val exception = assertFailsWith<IllegalArgumentException> {
            cardDatabase {
                name = "cards"
                cardDefinitions = listOf(
                    cardDefinition {
                        name = "Forest"
                        types = listOf(Land)
                    },
                    cardDefinition {
                        name = "Forest"
                        types = listOf(Land)
                    }
                )
            }
        }

        assertEquals("Duplicate card definitions: Forest.", exception.message)
    }

    @Test
    fun rejectsCardDatabaseFieldsAssignedMoreThanOnce() {
        val duplicateName = assertFailsWith<IllegalArgumentException> {
            cardDatabase {
                name = "cards"
                name = "otherCards"
            }
        }
        assertEquals("Property name can only be assigned once.", duplicateName.message)

        val cardDefinitions = assertFailsWith<IllegalArgumentException> {
            cardDatabase {
                name = "cards"
                this.cardDefinitions = emptyList()
                this.cardDefinitions = emptyList()
            }
        }
        assertEquals("Property cardDefinitions can only be assigned once.", cardDefinitions.message)
    }

    @Test
    fun requiresCardDatabaseName() {
        val exception = assertFailsWith<IllegalArgumentException> {
            cardDatabase {
                cardDefinitions = emptyList()
            }
        }

        assertEquals("Card database requires a name.", exception.message)
    }

    @Test
    fun rejectsEmptyNames() {
        val emptyCardDatabaseName = assertFailsWith<IllegalArgumentException> {
            cardDatabase {
                name = ""
                cardDefinitions = emptyList()
            }
        }
        assertEquals("Card database name cannot be empty.", emptyCardDatabaseName.message)

        val emptyCardDefinitionName = assertFailsWith<IllegalArgumentException> {
            cardDatabase {
                name = "cards"
                cardDefinitions = listOf(
                    cardDefinition {
                        name = ""
                    }
                )
            }
        }
        assertEquals("Card definition name cannot be empty.", emptyCardDefinitionName.message)
    }

    @Test
    fun requiresCardDefinitions() {
        val exception = assertFailsWith<IllegalArgumentException> {
            cardDatabase {
                name = "cards"
            }
        }

        assertEquals("Card database requires cardDefinitions.", exception.message)
    }

    @Test
    fun requiresPowerAndToughnessToBeSpecifiedTogether() {
        val exception = assertFailsWith<IllegalArgumentException> {
            cardDatabase {
                name = "cards"
                cardDefinitions = listOf(
                    cardDefinition {
                        name = "Grizzly Bears"
                        power = 2
                    }
                )
            }
        }

        assertEquals("Card definition must specify both power and toughness, or neither.", exception.message)
    }

    @Test
    fun requiresCardDefinitionType() {
        val exception = assertFailsWith<IllegalArgumentException> {
            cardDatabase {
                name = "cards"
                cardDefinitions = listOf(
                    cardDefinition {
                        name = "Forest"
                    }
                )
            }
        }

        assertEquals("Card definition requires at least one type.", exception.message)
    }

    @Test
    fun rejectsSubTypesThatDoNotMatchCardDefinitionTypes() {
        val exception = assertFailsWith<IllegalArgumentException> {
            cardDatabase {
                name = "cards"
                cardDefinitions = listOf(
                    cardDefinition {
                        name = "Creature Aura"
                        types = listOf(Creature)
                        subTypes = listOf(Aura)
                    }
                )
            }
        }

        assertEquals("Card definition subTypes are not valid for its types: Aura.", exception.message)
    }

    @Test
    fun rejectsCardDefinitionFieldsAssignedMoreThanOnce() {
        assertDuplicateCardDefinitionField("name") {
            name = "Forest"
            name = "Mountain"
        }
        assertDuplicateCardDefinitionField("superTypes") {
            name = "Forest"
            superTypes = listOf(Basic)
            superTypes = listOf(Legendary)
        }
        assertDuplicateCardDefinitionField("types") {
            name = "Forest"
            types = listOf(Land)
            types = listOf(Creature)
        }
        assertDuplicateCardDefinitionField("subTypes") {
            name = "Forest"
            subTypes = listOf(Forest)
            subTypes = listOf(Island)
        }
        assertDuplicateCardDefinitionField("manaCost") {
            name = "Grizzly Bears"
            manaCost = listOf(ManaSymbol.M1, ManaSymbol.G)
            manaCost = listOf(ManaSymbol.M2, ManaSymbol.G)
        }
        assertDuplicateCardDefinitionField("power") {
            name = "Grizzly Bears"
            power = 2
            power = 3
        }
        assertDuplicateCardDefinitionField("toughness") {
            name = "Grizzly Bears"
            toughness = 2
            toughness = 3
        }
    }

    private fun assertDuplicateCardDefinitionField(
        field: String,
        init: @MtgDsl CardDefinitionBuilder.() -> Unit
    ) {
        val exception = assertFailsWith<IllegalArgumentException> {
            cardDatabase {
                name = "cards"
                cardDefinitions = listOf(cardDefinition(init))
            }
        }
        assertEquals("Property $field can only be assigned once.", exception.message)
    }
}
