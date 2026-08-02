package com.ayaziangames.mtg.model

import kotlin.reflect.KClass

sealed interface CardType {
    val name: String
    val subTypeType: KClass<out SubType>
}

data object Artifact : CardType {
    override val name: String = "Artifact"
    override val subTypeType: KClass<out ArtifactSubType> = ArtifactSubType::class
}

data object Creature : CardType {
    override val name: String = "Creature"
    override val subTypeType: KClass<out CreatureSubType> = CreatureSubType::class
}

data object Enchantment : CardType {
    override val name: String = "Enchantment"
    override val subTypeType: KClass<out EnchantmentSubType> = EnchantmentSubType::class
}

data object Instant : CardType {
    override val name: String = "Instant"
    override val subTypeType: KClass<out InstantSubType> = InstantSubType::class
}

data object Land : CardType {
    override val name: String = "Land"
    override val subTypeType: KClass<out LandSubType> = LandSubType::class
}

data object Planeswalker : CardType {
    override val name: String = "Planeswalker"
    override val subTypeType: KClass<out PlaneswalkerSubType> = PlaneswalkerSubType::class
}

data object Sorcery : CardType {
    override val name: String = "Sorcery"
    override val subTypeType: KClass<out SorcerySubType> = SorcerySubType::class
}
