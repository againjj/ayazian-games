package com.ayaziangames.mtg.model

sealed interface SubType {
    val name: String
}

sealed interface ArtifactSubType : SubType
sealed interface CreatureSubType : SubType
sealed interface EnchantmentSubType : SubType
sealed interface InstantSubType : SubType
sealed interface LandSubType : SubType
sealed interface BasicLandType : LandSubType
sealed interface PlaneswalkerSubType : SubType
sealed interface SorcerySubType : SubType

data object Clue : ArtifactSubType { override val name: String = "Clue" }
data object Contraption : ArtifactSubType { override val name: String = "Contraption" }
data object Equipment : ArtifactSubType { override val name: String = "Equipment" }
data object Food : ArtifactSubType { override val name: String = "Food" }
data object Gold : ArtifactSubType { override val name: String = "Gold" }
data object Treasure : ArtifactSubType { override val name: String = "Treasure" }
data object Vehicle : ArtifactSubType { override val name: String = "Vehicle" }

data object Ally : CreatureSubType { override val name: String = "Ally" }
data object Angel : CreatureSubType { override val name: String = "Angel" }
data object Ape : CreatureSubType { override val name: String = "Ape" }
data object Archer : CreatureSubType { override val name: String = "Archer" }
data object Artificer : CreatureSubType { override val name: String = "Artificer" }
data object Assassin : CreatureSubType { override val name: String = "Assassin" }
data object Barbarian : CreatureSubType { override val name: String = "Barbarian" }
data object Bear : CreatureSubType { override val name: String = "Bear" }
data object Beast : CreatureSubType { override val name: String = "Beast" }
data object Berserker : CreatureSubType { override val name: String = "Berserker" }
data object Bird : CreatureSubType { override val name: String = "Bird" }
data object Camel : CreatureSubType { override val name: String = "Camel" }
data object Cat : CreatureSubType { override val name: String = "Cat" }
data object Centaur : CreatureSubType { override val name: String = "Centaur" }
data object Cleric : CreatureSubType { override val name: String = "Cleric" }
data object Construct : CreatureSubType { override val name: String = "Construct" }
data object Coward : CreatureSubType { override val name: String = "Coward" }
data object Demigod : CreatureSubType { override val name: String = "Demigod" }
data object Demon : CreatureSubType { override val name: String = "Demon" }
data object Deserter : CreatureSubType { override val name: String = "Deserter" }
data object Devil : CreatureSubType { override val name: String = "Devil" }
data object Dinosaur : CreatureSubType { override val name: String = "Dinosaur" }
data object Dragon : CreatureSubType { override val name: String = "Dragon" }
data object Drake : CreatureSubType { override val name: String = "Drake" }
data object Druid : CreatureSubType { override val name: String = "Druid" }
data object Dryad : CreatureSubType { override val name: String = "Dryad" }
data object Dwarf : CreatureSubType { override val name: String = "Dwarf" }
data object Egg : CreatureSubType { override val name: String = "Egg" }
data object Elder : CreatureSubType { override val name: String = "Elder" }
data object Eldrazi : CreatureSubType { override val name: String = "Eldrazi" }
data object Elemental : CreatureSubType { override val name: String = "Elemental" }
data object Elephant : CreatureSubType { override val name: String = "Elephant" }
data object Elf : CreatureSubType { override val name: String = "Elf" }
data object Faerie : CreatureSubType { override val name: String = "Faerie" }
data object Frog : CreatureSubType { override val name: String = "Frog" }
data object Fungus : CreatureSubType { override val name: String = "Fungus" }
data object Germ : CreatureSubType { override val name: String = "Germ" }
data object Giant : CreatureSubType { override val name: String = "Giant" }
data object Gnome : CreatureSubType { override val name: String = "Gnome" }
data object Goat : CreatureSubType { override val name: String = "Goat" }
data object Goblin : CreatureSubType { override val name: String = "Goblin" }
data object God : CreatureSubType { override val name: String = "God" }
data object Golem : CreatureSubType { override val name: String = "Golem" }
data object Homunculus : CreatureSubType { override val name: String = "Homunculus" }
data object Horror : CreatureSubType { override val name: String = "Horror" }
data object Horse : CreatureSubType { override val name: String = "Horse" }
data object Human : CreatureSubType { override val name: String = "Human" }
data object Hydra : CreatureSubType { override val name: String = "Hydra" }
data object Illusion : CreatureSubType { override val name: String = "Illusion" }
data object Imp : CreatureSubType { override val name: String = "Imp" }
data object Insect : CreatureSubType { override val name: String = "Insect" }
data object Kithkin : CreatureSubType { override val name: String = "Kithkin" }
data object Knight : CreatureSubType { override val name: String = "Knight" }
data object Kobold : CreatureSubType { override val name: String = "Kobold" }
data object Mercenary : CreatureSubType { override val name: String = "Mercenary" }
data object Merfolk : CreatureSubType { override val name: String = "Merfolk" }
data object Minotaur : CreatureSubType { override val name: String = "Minotaur" }
data object Myr : CreatureSubType { override val name: String = "Myr" }
data object Ninja : CreatureSubType { override val name: String = "Ninja" }
data object Octopus : CreatureSubType { override val name: String = "Octopus" }
data object Ogre : CreatureSubType { override val name: String = "Ogre" }
data object Ooze : CreatureSubType { override val name: String = "Ooze" }
data object Plant : CreatureSubType { override val name: String = "Plant" }
data object Ranger : CreatureSubType { override val name: String = "Ranger" }
data object Rat : CreatureSubType { override val name: String = "Rat" }
data object Rebel : CreatureSubType { override val name: String = "Rebel" }
data object Rhino : CreatureSubType { override val name: String = "Rhino" }
data object Saproling : CreatureSubType { override val name: String = "Saproling" }
data object Satyr : CreatureSubType { override val name: String = "Satyr" }
data object Scarecrow : CreatureSubType { override val name: String = "Scarecrow" }
data object Serpent : CreatureSubType { override val name: String = "Serpent" }
data object Shade : CreatureSubType { override val name: String = "Shade" }
data object Shaman : CreatureSubType { override val name: String = "Shaman" }
data object Shapeshifter : CreatureSubType { override val name: String = "Shapeshifter" }
data object Skeleton : CreatureSubType { override val name: String = "Skeleton" }
data object Sliver : CreatureSubType { override val name: String = "Sliver" }
data object Snake : CreatureSubType { override val name: String = "Snake" }
data object Soldier : CreatureSubType { override val name: String = "Soldier" }
data object Spawn : CreatureSubType { override val name: String = "Spawn" }
data object Spider : CreatureSubType { override val name: String = "Spider" }
data object Spirit : CreatureSubType { override val name: String = "Spirit" }
data object Squirrel : CreatureSubType { override val name: String = "Squirrel" }
data object Thopter : CreatureSubType { override val name: String = "Thopter" }
data object Treefolk : CreatureSubType { override val name: String = "Treefolk" }
data object Troll : CreatureSubType { override val name: String = "Troll" }
data object Vampire : CreatureSubType { override val name: String = "Vampire" }
data object Wall : CreatureSubType { override val name: String = "Wall" }
data object Warrior : CreatureSubType { override val name: String = "Warrior" }
data object Weird : CreatureSubType { override val name: String = "Weird" }
data object Werewolf : CreatureSubType { override val name: String = "Werewolf" }
data object Wizard : CreatureSubType { override val name: String = "Wizard" }
data object Wolf : CreatureSubType { override val name: String = "Wolf" }
data object Worm : CreatureSubType { override val name: String = "Worm" }
data object Wurm : CreatureSubType { override val name: String = "Wurm" }
data object Zombie : CreatureSubType { override val name: String = "Zombie" }

data object Aura : EnchantmentSubType { override val name: String = "Aura" }
data object Curse : EnchantmentSubType { override val name: String = "Curse" }
data object Saga : EnchantmentSubType { override val name: String = "Saga" }

data object Adventure : InstantSubType, SorcerySubType { override val name: String = "Adventure" }
data object Arcane : InstantSubType, SorcerySubType { override val name: String = "Arcane" }
data object Lesson : InstantSubType, SorcerySubType { override val name: String = "Lesson" }
data object Trap : InstantSubType { override val name: String = "Trap" }

data object Cave : LandSubType { override val name: String = "Cave" }
data object Desert : LandSubType { override val name: String = "Desert" }
data object Forest : BasicLandType { override val name: String = "Forest" }
data object Gate : LandSubType { override val name: String = "Gate" }
data object Island : BasicLandType { override val name: String = "Island" }
data object Lair : LandSubType { override val name: String = "Lair" }
data object Locus : LandSubType { override val name: String = "Locus" }
data object Mine : LandSubType { override val name: String = "Mine" }
data object Mountain : BasicLandType { override val name: String = "Mountain" }
data object Plains : BasicLandType { override val name: String = "Plains" }
data object Planet : LandSubType { override val name: String = "Planet" }
data object Sphere : LandSubType { override val name: String = "Sphere" }
data object Swamp : BasicLandType { override val name: String = "Swamp" }
data object Tower : LandSubType { override val name: String = "Tower" }
data object Town : LandSubType { override val name: String = "Town" }

data object Ajani : PlaneswalkerSubType { override val name: String = "Ajani" }
data object Bolas : PlaneswalkerSubType { override val name: String = "Bolas" }
data object Chandra : PlaneswalkerSubType { override val name: String = "Chandra" }
data object Dack : PlaneswalkerSubType { override val name: String = "Dack" }
data object Elspeth : PlaneswalkerSubType { override val name: String = "Elspeth" }
data object Garruk : PlaneswalkerSubType { override val name: String = "Garruk" }
data object Gideon : PlaneswalkerSubType { override val name: String = "Gideon" }
data object Jace : PlaneswalkerSubType { override val name: String = "Jace" }
data object Jared : PlaneswalkerSubType { override val name: String = "Jared" }
data object Karn : PlaneswalkerSubType { override val name: String = "Karn" }
data object Kiora : PlaneswalkerSubType { override val name: String = "Kiora" }
data object Liliana : PlaneswalkerSubType { override val name: String = "Liliana" }
data object Nissa : PlaneswalkerSubType { override val name: String = "Nissa" }
data object Sarkhan : PlaneswalkerSubType { override val name: String = "Sarkhan" }
data object Serra : PlaneswalkerSubType { override val name: String = "Serra" }
data object Sorin : PlaneswalkerSubType { override val name: String = "Sorin" }
data object Teferi : PlaneswalkerSubType { override val name: String = "Teferi" }
data object Tezzeret : PlaneswalkerSubType { override val name: String = "Tezzeret" }
data object Venser : PlaneswalkerSubType { override val name: String = "Venser" }
