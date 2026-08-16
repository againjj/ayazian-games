package com.ayaziangames.mtg.model

class GameState(
    val players: List<PlayerState>,
    val activePlayer: Int,
    val phase: GamePhase,
    val step: GameStep? = null,
    val playerWithPriority: Int? = null
) {
    val player: List<PlayerState>
        get() = players

    fun update(
        players: List<PlayerState> = this.players,
        activePlayer: Int = this.activePlayer,
        phase: GamePhase = this.phase,
        step: GameStep? = this.step,
        playerWithPriority: Int? = this.playerWithPriority
    ): GameState =
        if (
            players === this.players &&
            activePlayer == this.activePlayer &&
            phase === this.phase &&
            step === this.step &&
            playerWithPriority == this.playerWithPriority
        ) {
            this
        } else {
            GameState(
                players = players,
                activePlayer = activePlayer,
                phase = phase,
                step = step,
                playerWithPriority = playerWithPriority
            )
        }
}

class PlayerState(
    override val id: GameObjectId = GameObjectIds.next(),
    val deck: List<Card>,
    val library: Library,
    val battlefield: Battlefield,
    val hand: Hand,
    val life: Int,
    val stack: Stack = Stack(emptyList()),
    val graveyard: Graveyard = Graveyard(emptyList()),
    val landsPlayedThisTurn: Int = 0,
    val winLossState: WinLossState? = null
) : GameObject {
    fun update(
        id: GameObjectId = this.id,
        deck: List<Card> = this.deck,
        library: Library = this.library,
        battlefield: Battlefield = this.battlefield,
        hand: Hand = this.hand,
        stack: Stack = this.stack,
        graveyard: Graveyard = this.graveyard,
        life: Int = this.life,
        landsPlayedThisTurn: Int = this.landsPlayedThisTurn,
        winLossState: WinLossState? = this.winLossState
    ): PlayerState =
        if (
            id == this.id &&
            deck === this.deck &&
            library === this.library &&
            battlefield === this.battlefield &&
            hand === this.hand &&
            stack === this.stack &&
            graveyard === this.graveyard &&
            life == this.life &&
            landsPlayedThisTurn == this.landsPlayedThisTurn &&
            winLossState === this.winLossState
        ) {
            this
        } else {
            PlayerState(
                id = id,
                deck = deck,
                library = library,
                battlefield = battlefield,
                hand = hand,
                life = life,
                stack = stack,
                graveyard = graveyard,
                landsPlayedThisTurn = landsPlayedThisTurn,
                winLossState = winLossState
            )
        }

    override fun equals(other: Any?): Boolean =
        other is PlayerState && id == other.id

    override fun hashCode(): Int = id.hashCode()
}

sealed interface Zone {
    val cards: List<Card>
}

class Library(
    override val cards: List<Card>
) : Zone {
    fun update(
        cards: List<Card> = this.cards
    ): Library =
        if (cards === this.cards) {
            this
        } else {
            Library(cards)
        }
}

class Hand(
    override val cards: List<Card>
) : Zone {
    fun update(
        cards: List<Card> = this.cards
    ): Hand =
        if (cards === this.cards) {
            this
        } else {
            Hand(cards)
        }
}

class Stack(
    val spells: List<Spell>
) {
    val cards: List<Card>
        get() = spells.map { it.card }

    fun update(
        spells: List<Spell> = this.spells
    ): Stack =
        if (spells === this.spells) {
            this
        } else {
            Stack(spells)
        }
}

class Spell(
    val card: Card,
    override val id: GameObjectId = GameObjectIds.next()
) : GameObject {
    fun update(card: Card = this.card, id: GameObjectId = this.id): Spell =
        if (card === this.card && id == this.id) this else Spell(card, id)

    override fun equals(other: Any?): Boolean =
        other is Spell && id == other.id

    override fun hashCode(): Int = id.hashCode()
}

class Graveyard(
    override val cards: List<Card>
) : Zone {
    fun update(
        cards: List<Card> = this.cards
    ): Graveyard =
        if (cards === this.cards) {
            this
        } else {
            Graveyard(cards)
        }
}

class Battlefield(
    val permanents: List<Permanent>
) : Zone {
    override val cards: List<Card> = permanents.map { it.card }

    fun update(
        permanents: List<Permanent> = this.permanents
    ): Battlefield =
        if (permanents === this.permanents) {
            this
        } else {
            Battlefield(permanents)
        }
}

class Permanent(
    val card: Card,
    val tapped: Boolean,
    override val id: GameObjectId = GameObjectIds.next()
) : GameObject {
    val definition: CardDefinition
        get() = card.definition
    val name: String
        get() = card.name
    val superTypes: List<SuperType>
        get() = card.superTypes
    val types: List<CardType>
        get() = card.types
    val subTypes: List<SubType>
        get() = card.subTypes
    val manaCost: List<ManaSymbol>?
        get() = card.manaCost
    val power: Int?
        get() = card.power
    val toughness: Int?
        get() = card.toughness

    fun update(
        card: Card = this.card,
        tapped: Boolean = this.tapped,
        id: GameObjectId = this.id
    ): Permanent =
        if (
            card === this.card &&
            tapped == this.tapped &&
            id == this.id
        ) {
            this
        } else {
            Permanent(
                card = card,
                tapped = tapped,
                id = id
            )
        }

    override fun equals(other: Any?): Boolean =
        other is Permanent && id == other.id

    override fun hashCode(): Int = id.hashCode()
}

internal fun GameState.allGameObjects(): List<GameObject> =
    players.flatMap { player ->
        listOf(player) + player.deck + player.stack.spells + player.battlefield.permanents
    }

enum class GamePhase {
    BEGINNING,
    MAIN_PHASE_1,
    COMBAT,
    MAIN_PHASE_2,
    ENDING
}

enum class GameStep {
    UNTAP_STEP,
    UPKEEP,
    DRAW_STEP,
    BEGINNING_OF_COMBAT,
    DECLARE_ATTACKERS,
    DECLARE_BLOCKERS,
    COMBAT_DAMAGE,
    END_OF_COMBAT,
    END_STEP,
    CLEANUP
}

enum class WinLossState {
    PLAYER_LOST,
    PLAYER_WON
}

val BEGINNING = GamePhase.BEGINNING
val MAIN_PHASE_1 = GamePhase.MAIN_PHASE_1
val COMBAT = GamePhase.COMBAT
val MAIN_PHASE_2 = GamePhase.MAIN_PHASE_2
val ENDING = GamePhase.ENDING

val UNTAP_STEP = GameStep.UNTAP_STEP
val UPKEEP = GameStep.UPKEEP
val DRAW_STEP = GameStep.DRAW_STEP
val BEGINNING_OF_COMBAT = GameStep.BEGINNING_OF_COMBAT
val DECLARE_ATTACKERS = GameStep.DECLARE_ATTACKERS
val DECLARE_BLOCKERS = GameStep.DECLARE_BLOCKERS
val COMBAT_DAMAGE = GameStep.COMBAT_DAMAGE
val END_OF_COMBAT = GameStep.END_OF_COMBAT
val END_STEP = GameStep.END_STEP
val CLEANUP = GameStep.CLEANUP

val PLAYER_LOST = WinLossState.PLAYER_LOST
val PLAYER_WON = WinLossState.PLAYER_WON
