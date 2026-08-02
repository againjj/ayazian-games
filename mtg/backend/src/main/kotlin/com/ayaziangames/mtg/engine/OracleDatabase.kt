package com.ayaziangames.mtg.engine

import com.ayaziangames.mtg.dsl.cardDatabase
import com.ayaziangames.mtg.dsl.cardDefinition
import com.ayaziangames.mtg.model.Basic
import com.ayaziangames.mtg.model.Bear
import com.ayaziangames.mtg.model.Creature
import com.ayaziangames.mtg.model.Forest
import com.ayaziangames.mtg.model.Goblin
import com.ayaziangames.mtg.model.Land
import com.ayaziangames.mtg.model.ManaSymbol.G
import com.ayaziangames.mtg.model.ManaSymbol.M1
import com.ayaziangames.mtg.model.ManaSymbol.R
import com.ayaziangames.mtg.model.Mountain
import com.ayaziangames.mtg.model.Warrior

object OracleDatabase {
    val cards = cardDatabase {
        name = "cardDatabase"
        cardDefinitions = listOf(
            cardDefinition {
                name = "Forest"
                superTypes = listOf(Basic)
                types = listOf(Land)
                subTypes = listOf(Forest)
            },
            cardDefinition {
                name = "Grizzly Bears"
                types = listOf(Creature)
                subTypes = listOf(Bear)
                manaCost = listOf(M1, G)
                power = 2
                toughness = 2
            },
            cardDefinition {
                name = "Mountain"
                superTypes = listOf(Basic)
                types = listOf(Land)
                subTypes = listOf(Mountain)
            },
            cardDefinition {
                name = "Goblin Assailant"
                types = listOf(Creature)
                subTypes = listOf(Goblin, Warrior)
                manaCost = listOf(M1, R)
                power = 2
                toughness = 2
            }
        )
    }
}
