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

    fun serialize(): String =
        buildString {
            appendLine("gameState {")
            appendLine(listAssignment("players", players) { it.serialize() }.indentBy(4))
            appendLine("    activePlayer = $activePlayer")
            appendLine("    phase = ${phase.name}")
            if (step != null) {
                appendLine("    step = ${step.name}")
            }
            if (playerWithPriority != null) {
                appendLine("    playerWithPriority = $playerWithPriority")
            }
            append("}")
        }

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
    val deck: List<Card>,
    val library: Library,
    val battlefield: Battlefield,
    val hand: Hand,
    val life: Int,
    val stack: Stack = Stack(emptyList()),
    val graveyard: Graveyard = Graveyard(emptyList()),
    val landsPlayedThisTurn: Int = 0,
    val winLossState: WinLossState? = null
) {
    fun serialize(): String =
        buildString {
            appendLine("player {")
            appendLine(listAssignment("deck", deck) { it.serialize() }.indentBy(4))
            appendLine(library.serialize(deck).indentBy(4))
            appendLine(hand.serialize(deck).indentBy(4))
            if (stack.cards.isNotEmpty()) {
                appendLine(stack.serialize(deck).indentBy(4))
            }
            appendLine(battlefield.serialize(deck).indentBy(4))
            appendLine(graveyard.serialize(deck).indentBy(4))
            appendLine("    life = $life")
            if (landsPlayedThisTurn != 0) {
                appendLine("    landsPlayedThisTurn = $landsPlayedThisTurn")
            }
            if (winLossState != null) {
                appendLine("    winLossState = ${winLossState.name}")
            }
            append("}")
        }

    fun update(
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
}

sealed interface Zone {
    val cards: List<Card>
}

class Library(
    override val cards: List<Card>
) : Zone {
    fun serialize(deck: List<Card>): String =
        listAssignment("library", cards) { "deckCard(${deck.indexOfCardByIdentity(it)})" }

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
    fun serialize(deck: List<Card>): String =
        listAssignment("hand", cards) { "deckCard(${deck.indexOfCardByIdentity(it)})" }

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
    override val cards: List<Card>
) : Zone {
    fun serialize(deck: List<Card>): String =
        listAssignment("stack", cards) { "deckCard(${deck.indexOfCardByIdentity(it)})" }

    fun update(
        cards: List<Card> = this.cards
    ): Stack =
        if (cards === this.cards) {
            this
        } else {
            Stack(cards)
        }
}

class Graveyard(
    override val cards: List<Card>
) : Zone {
    fun serialize(deck: List<Card>): String =
        listAssignment("graveyard", cards) { "deckCard(${deck.indexOfCardByIdentity(it)})" }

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

    fun serialize(deck: List<Card>): String =
        listAssignment("battlefield", permanents) { it.serialize(deck) }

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
    val tapped: Boolean
) {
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

    fun serialize(deck: List<Card>): String =
        buildString {
            appendLine("permanent {")
            appendLine("    card = deckCard(${deck.indexOfCardByIdentity(card)})")
            appendLine("    tapped = $tapped")
            append("}")
        }

    fun update(
        card: Card = this.card,
        tapped: Boolean = this.tapped
    ): Permanent =
        if (
            card === this.card &&
            tapped == this.tapped
        ) {
            this
        } else {
            Permanent(
                card = card,
                tapped = tapped
            )
        }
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

private fun List<Card>.indexOfCardByIdentity(card: Card): Int {
    val index = indexOfFirst { it === card }
    require(index >= 0) { "Zone card ${card.definition.name} is not in the player's deck." }
    return index
}

private fun <T> listAssignment(
    name: String,
    items: List<T>,
    serializeItem: (T) -> String
): String =
    if (items.isEmpty()) {
        "$name = emptyList()"
    } else {
        buildString {
            appendLine("$name = listOf(")
            append(items.joinToString(",\n") { serializeItem(it).indentBy(4) })
            appendLine()
            append(")")
        }
    }
