package com.ayaziangames.mtg.dsl

import com.ayaziangames.mtg.model.BEGINNING_OF_COMBAT
import com.ayaziangames.mtg.model.Battlefield
import com.ayaziangames.mtg.model.CLEANUP
import com.ayaziangames.mtg.model.COMBAT_DAMAGE
import com.ayaziangames.mtg.model.Card
import com.ayaziangames.mtg.model.CardDatabase
import com.ayaziangames.mtg.model.DECLARE_ATTACKERS
import com.ayaziangames.mtg.model.DECLARE_BLOCKERS
import com.ayaziangames.mtg.model.DRAW_STEP
import com.ayaziangames.mtg.model.END_OF_COMBAT
import com.ayaziangames.mtg.model.END_STEP
import com.ayaziangames.mtg.model.GamePhase
import com.ayaziangames.mtg.model.GameObjectId
import com.ayaziangames.mtg.model.GamePhase.BEGINNING
import com.ayaziangames.mtg.model.GamePhase.COMBAT
import com.ayaziangames.mtg.model.GamePhase.ENDING
import com.ayaziangames.mtg.model.GamePhase.MAIN_PHASE_1
import com.ayaziangames.mtg.model.GamePhase.MAIN_PHASE_2
import com.ayaziangames.mtg.model.GameState
import com.ayaziangames.mtg.model.GameStep
import com.ayaziangames.mtg.model.Graveyard
import com.ayaziangames.mtg.model.Hand
import com.ayaziangames.mtg.model.Library
import com.ayaziangames.mtg.model.Permanent
import com.ayaziangames.mtg.model.PlayerState
import com.ayaziangames.mtg.model.Stack
import com.ayaziangames.mtg.model.Spell
import com.ayaziangames.mtg.model.UNTAP_STEP
import com.ayaziangames.mtg.model.UPKEEP
import com.ayaziangames.mtg.model.WinLossState
import java.util.IdentityHashMap

@MtgDsl
class GameStateBuilder internal constructor(
    private val availableCards: CardDatabase
) {
    private val assignedPlayers = SingleAssignment<List<PlayerState>?>("players", null)
    private val assignedActivePlayer = SingleAssignment<Int?>("activePlayer", null)
    private val assignedPhase = SingleAssignment<GamePhase?>("phase", null)
    private val assignedStep = SingleAssignment<GameStep?>("step", null)
    private val assignedPlayerWithPriority = SingleAssignment<Int?>("playerWithPriority", null)

    var players: List<PlayerState>
        get() = requireNotNull(assignedPlayers.value) { "Game state requires players." }
        set(value) = assignedPlayers.set(value)
    var activePlayer: Int?
        get() = assignedActivePlayer.value
        set(value) = assignedActivePlayer.set(value)
    var phase: GamePhase?
        get() = assignedPhase.value
        set(value) = assignedPhase.set(value)
    var step: GameStep?
        get() = assignedStep.value
        set(value) = assignedStep.set(value)
    var playerWithPriority: Int?
        get() = assignedPlayerWithPriority.value
        set(value) = assignedPlayerWithPriority.set(value)

    fun player(init: @MtgDsl PlayerStateBuilder.() -> Unit): PlayerState =
        PlayerStateBuilder(availableCards).apply(init).build()

    internal fun build(): GameState {
        val builtPhase = requireNotNull(phase) { "Game state requires phase." }
        validatePhaseStep(builtPhase, step)
        val builtPlayers = players.withDeterministicGameObjectIds()
        val builtActivePlayer = requireNotNull(activePlayer) { "Game state requires activePlayer." }
        require(builtActivePlayer in builtPlayers.indices) {
            "Active player $builtActivePlayer must be in range 0..${builtPlayers.lastIndex}."
        }
        val builtPlayerWithPriority = playerWithPriority ?: defaultPlayerWithPriority(builtPhase, step)
        validatePlayerWithPriority(builtPhase, step, builtPlayerWithPriority, builtPlayers.indices)
        return GameState(
            players = builtPlayers.toList(),
            activePlayer = builtActivePlayer,
            phase = builtPhase,
            step = step,
            playerWithPriority = builtPlayerWithPriority
        )
    }
}

private fun List<PlayerState>.withDeterministicGameObjectIds(): List<PlayerState> {
    var nextId = 1L
    fun newId(): GameObjectId = GameObjectId(nextId++)

    return map { player ->
        val playerId = newId()
        val cards = IdentityHashMap<Card, Card>()
        val deck = player.deck.map { card -> Card(card.definition, newId()).also { cards[card] = it } }
        fun mapped(card: Card): Card = requireNotNull(cards[card]) { "Deck card is missing from the player's deck." }
        PlayerState(
            id = playerId,
            deck = deck,
            library = Library(player.library.cards.map(::mapped)),
            hand = Hand(player.hand.cards.map(::mapped)),
            stack = Stack(player.stack.spells.map { spell -> Spell(mapped(spell.card), newId()) }),
            battlefield = Battlefield(player.battlefield.permanents.map { permanent ->
                Permanent(mapped(permanent.card), permanent.tapped, newId())
            }),
            graveyard = Graveyard(player.graveyard.cards.map(::mapped)),
            life = player.life,
            landsPlayedThisTurn = player.landsPlayedThisTurn,
            winLossState = player.winLossState
        )
    }
}

@MtgDsl
class PlayerStateBuilder internal constructor(
    private val availableCards: CardDatabase
) {
    private val assignedDeck = SingleAssignment<List<Card>?>("deck", null)
    private val assignedLibrary = SingleAssignment("library", emptyList<Card>())
    private val assignedHand = SingleAssignment("hand", emptyList<Card>())
    private val assignedStack = SingleAssignment("stack", emptyList<Card>())
    private val assignedBattlefield = SingleAssignment("battlefield", emptyList<Permanent>())
    private val assignedGraveyard = SingleAssignment("graveyard", emptyList<Card>())
    private val assignedLife = SingleAssignment<Int?>("life", null)
    private val assignedLandsPlayedThisTurn = SingleAssignment("landsPlayedThisTurn", 0)
    private val assignedWinLossState = SingleAssignment<WinLossState?>("winLossState", null)

    var deck: List<Card>
        get() = deck()
        set(value) = assignedDeck.set(value)
    var library: List<Card>
        get() = assignedLibrary.value
        set(value) = assignedLibrary.set(value)
    var hand: List<Card>
        get() = assignedHand.value
        set(value) = assignedHand.set(value)
    var stack: List<Card>
        get() = assignedStack.value
        set(value) = assignedStack.set(value)
    var battlefield: List<Permanent>
        get() = assignedBattlefield.value
        set(value) = assignedBattlefield.set(value)
    var graveyard: List<Card>
        get() = assignedGraveyard.value
        set(value) = assignedGraveyard.set(value)
    var life: Int?
        get() = assignedLife.value
        set(value) = assignedLife.set(value)
    var landsPlayedThisTurn: Int
        get() = assignedLandsPlayedThisTurn.value
        set(value) = assignedLandsPlayedThisTurn.set(value)
    var winLossState: WinLossState?
        get() = assignedWinLossState.value
        set(value) = assignedWinLossState.set(value)

    fun card(name: String): Card =
        Card(availableCards.cardNamed(name))

    fun deckCard(index: Int): Card =
        deck().cardAt(index)

    fun permanent(init: @MtgDsl PermanentBuilder.() -> Unit): Permanent =
        PermanentBuilder(deck()).apply(init).build()

    internal fun build(): PlayerState {
        val builtDeck = deck()
        val builtLibrary = Library(assignedLibrary.value)
        val builtStackCards = assignedStack.value
        val builtBattlefield = Battlefield(assignedBattlefield.value)
        val builtHand = Hand(assignedHand.value)
        val builtGraveyard = Graveyard(assignedGraveyard.value)
        val builtLife = requireNotNull(life) { "Player state requires life." }
        val builtLandsPlayedThisTurn = landsPlayedThisTurn
        require(builtLife >= 0) { "Player life must be >= 0." }
        require(builtLandsPlayedThisTurn >= 0) { "Lands played this turn must be >= 0." }
        validateZonesUseDeckCardsExactlyOnce(
            builtDeck,
            builtLibrary,
            builtHand,
            Stack(builtStackCards.map(::Spell)),
            builtBattlefield,
            builtGraveyard
        )
        return PlayerState(
            deck = builtDeck.toList(),
            library = Library(builtLibrary.cards.toList()),
            battlefield = Battlefield(builtBattlefield.permanents.toList()),
            hand = Hand(builtHand.cards.toList()),
            stack = Stack(builtStackCards.map(::Spell)),
            graveyard = Graveyard(builtGraveyard.cards.toList()),
            life = builtLife,
            landsPlayedThisTurn = builtLandsPlayedThisTurn,
            winLossState = winLossState
        )
    }

    private fun deck(): List<Card> =
        requireNotNull(assignedDeck.value) { "Player state requires deck." }

    private fun validateZonesUseDeckCardsExactlyOnce(
        deck: List<Card>,
        library: Library,
        hand: Hand,
        stack: Stack,
        battlefield: Battlefield,
        graveyard: Graveyard
    ) {
        val deckCards = deck.identitySet()
        val zoneCards = library.cards + hand.cards + stack.cards + battlefield.cards + graveyard.cards
        val cardsFromOtherDecks = zoneCards.filter { it !in deckCards }
        require(cardsFromOtherDecks.isEmpty()) {
            "Zones can only contain cards from the same player's deck: ${cardsFromOtherDecks.names()}."
        }

        val usedCards = identitySetOf<Card>()
        val duplicateCards = mutableListOf<Card>()
        for (card in zoneCards) {
            if (!usedCards.add(card)) {
                duplicateCards += card
            }
        }
        require(duplicateCards.isEmpty()) {
            "A deck card can only be used once among all zones: ${duplicateCards.names()}."
        }

        val missingCards = deck.filter { it !in usedCards }
        require(missingCards.isEmpty()) {
            "All deck cards must occur in some zone: ${missingCards.names()}."
        }
    }
}

@MtgDsl
class PermanentBuilder internal constructor(
    private val deck: List<Card>
) {
    private val assignedCard = SingleAssignment<Card?>("card", null)
    private val assignedTapped = SingleAssignment("tapped", false)

    var card: Card?
        get() = assignedCard.value
        set(value) = assignedCard.set(value)
    var tapped: Boolean
        get() = assignedTapped.value
        set(value) = assignedTapped.set(value)

    fun deckCard(index: Int): Card =
        deck.cardAt(index)

    internal fun build(): Permanent =
        Permanent(
            card = requireNotNull(card) { "Permanent requires a card." },
            tapped = tapped
        )
}

private fun List<Card>.cardAt(index: Int): Card =
    getOrNull(index) ?: error("Deck does not contain a card at index $index.")

private fun validatePhaseStep(phase: GamePhase, step: GameStep?) {
    val validSteps = when (phase) {
        BEGINNING -> setOf(UNTAP_STEP, UPKEEP, DRAW_STEP)
        MAIN_PHASE_1 -> setOf(null)
        COMBAT -> setOf(BEGINNING_OF_COMBAT, DECLARE_ATTACKERS, DECLARE_BLOCKERS, COMBAT_DAMAGE, END_OF_COMBAT)
        MAIN_PHASE_2 -> setOf(null)
        ENDING -> setOf(END_STEP, CLEANUP)
    }
    require(step in validSteps) {
        "Step ${step?.name ?: "null"} is not valid for phase ${phase.name}."
    }
}

private fun validatePlayerWithPriority(
    phase: GamePhase,
    step: GameStep?,
    playerWithPriority: Int?,
    playerIndexes: IntRange
) {
    if (TurnState(phase, step) in priorityTurnStates) {
        require(playerWithPriority != null) {
            "Player with priority is required for ${phase.name}${step?.let { ", ${it.name}" } ?: ""}."
        }
        require(playerWithPriority in playerIndexes) {
            "Player with priority $playerWithPriority must be in range ${playerIndexes.first}..${playerIndexes.last}."
        }
    } else {
        require(playerWithPriority == null) {
            "Player with priority is only valid when priority actions are valid."
        }
    }
}

private fun defaultPlayerWithPriority(phase: GamePhase, step: GameStep?): Int? =
    if (TurnState(phase, step) in priorityTurnStates) 0 else null

private data class TurnState(
    val phase: GamePhase,
    val step: GameStep?
)

private val priorityTurnStates = setOf(
    TurnState(BEGINNING, UPKEEP),
    TurnState(MAIN_PHASE_1, null),
    TurnState(COMBAT, BEGINNING_OF_COMBAT),
    TurnState(COMBAT, DECLARE_ATTACKERS),
    TurnState(COMBAT, DECLARE_BLOCKERS),
    TurnState(COMBAT, COMBAT_DAMAGE),
    TurnState(COMBAT, END_OF_COMBAT),
    TurnState(MAIN_PHASE_2, null),
    TurnState(ENDING, END_STEP)
)

private fun <T : Any> identitySetOf(): MutableSet<T> =
    java.util.Collections.newSetFromMap(IdentityHashMap())

private fun <T : Any> Iterable<T>.identitySet(): MutableSet<T> =
    identitySetOf<T>().also { it.addAll(this) }

private fun Iterable<Card>.names(): String =
    joinToString { it.definition.name }
