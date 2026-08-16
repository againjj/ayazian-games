package com.ayaziangames.mtg.engine

import com.ayaziangames.mtg.dsl.actionByPlayer
import com.ayaziangames.mtg.dsl.cardDatabase
import com.ayaziangames.mtg.dsl.cardDefinition
import com.ayaziangames.mtg.dsl.game
import com.ayaziangames.mtg.dsl.gameState
import com.ayaziangames.mtg.model.Basic
import com.ayaziangames.mtg.model.CardReference
import com.ayaziangames.mtg.model.CastSpellAction
import com.ayaziangames.mtg.model.Creature
import com.ayaziangames.mtg.model.DrawCardsAction
import com.ayaziangames.mtg.model.Forest
import com.ayaziangames.mtg.model.Game
import com.ayaziangames.mtg.model.GamePhase
import com.ayaziangames.mtg.model.GameStep
import com.ayaziangames.mtg.model.Land
import com.ayaziangames.mtg.model.ManaSymbol.M1
import com.ayaziangames.mtg.model.ManaSymbol.M2
import com.ayaziangames.mtg.model.ManaSymbol.R
import com.ayaziangames.mtg.model.PermanentReference
import com.ayaziangames.mtg.model.PlayerAction
import com.ayaziangames.mtg.model.PlayerLostEvent
import com.ayaziangames.mtg.model.PlayerWonEvent
import com.ayaziangames.mtg.model.PlayLandAction
import com.ayaziangames.mtg.model.PriorityChangedEvent
import com.ayaziangames.mtg.model.ResolveSpellAction
import com.ayaziangames.mtg.model.Spell
import com.ayaziangames.mtg.model.TapPermanentsAction
import com.ayaziangames.mtg.model.TurnStateAdvancedEvent
import com.ayaziangames.mtg.model.UntapPermanentsAction
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertIs
import kotlin.test.assertNotEquals
import kotlin.test.assertNull

class MtgEngineTest {
    @Test
    fun resolvesForcedUntapAndRecordsTheGroupAndAdvanceEvent() {
        val game = testGame(GamePhase.BEGINNING, GameStep.UNTAP_STEP, tappedFirstPermanent = true)

        val actual = engine.resolveRequiredEntries(game)

        val untap = assertIs<UntapPermanentsAction>(actual.log[0])
        assertEquals(
            listOf(PermanentReference(game.gameState.player[0].battlefield.permanents[0].id)),
            untap.permanents
        )
        assertEquals(GamePhase.BEGINNING, actual.gameState.phase)
        assertEquals(GameStep.UPKEEP, actual.gameState.step)
        assertIs<TurnStateAdvancedEvent>(actual.log[1])
    }

    @Test
    fun playerPassRecordsInputThenPriorityEvent() {
        val game = testGame(GamePhase.BEGINNING, GameStep.UPKEEP)
        val input = actionByPlayer { player = 0; action = passPriority() }

        val actual = engine.performAction(game, input)

        assertEquals(listOf(input), actual.log.filterIsInstance<PlayerAction>())
        val event = assertIs<PriorityChangedEvent>(actual.log.last())
        assertEquals(game.gameState.player[1].id, event.player.id)
        assertEquals(1, actual.gameState.playerWithPriority)
    }

    @Test
    fun secondPriorityPassAdvancesAndAutomaticallyDraws() {
        val game = engine.performAction(
            testGame(GamePhase.BEGINNING, GameStep.UPKEEP),
            actionByPlayer { player = 0; action = passPriority() }
        )

        val actual = engine.performAction(game, actionByPlayer { player = 1; action = passPriority() })

        assertEquals(GamePhase.MAIN_PHASE_1, actual.gameState.phase)
        assertIs<TurnStateAdvancedEvent>(actual.log[3])
        assertIs<DrawCardsAction>(actual.log[4])
        assertIs<TurnStateAdvancedEvent>(actual.log[5])
    }

    @Test
    fun playingALandCreatesAPermanentWithItsOwnIdentity() {
        val game = testGame(GamePhase.MAIN_PHASE_1, null)
        val card = game.gameState.player[0].hand.cards.first()

        val actual = engine.performAction(game, actionByPlayer { player = 0; action = play(handCard(0)) })

        val action = assertIs<PlayLandAction>(actual.log.last())
        assertEquals(CardReference(card.id), action.card)
        assertNotEquals(card.id, action.permanent.id)
        assertEquals(action.permanent.id, actual.gameState.player[0].battlefield.permanents.last().id)
    }

    @Test
    fun castingThenPayingCreatesSpellAndPermanentObjects() {
        val game = testGame(GamePhase.MAIN_PHASE_1, null, handStartsWithSpell = true)
        val cast = engine.performAction(game, actionByPlayer { player = 0; action = cast(handCard(0)) })
        val castAction = assertIs<CastSpellAction>(cast.log.last())

        val actual = engine.performAction(cast, actionByPlayer { player = 0; action = tap(0) })

        assertIs<TapPermanentsAction>(actual.log[cast.log.size + 1])
        val resolve = assertIs<ResolveSpellAction>(actual.log.last())
        assertEquals(castAction.spell, resolve.spell)
        assertNull(actual.gameState.player[0].stack.spells.singleOrNull())
        assertEquals(resolve.permanent.id, actual.gameState.player[0].battlefield.permanents.last().id)
    }

    @Test
    fun emptyLibraryProducesLossAndWinEventsWithoutPlayerDrawInput() {
        val game = testGame(GamePhase.BEGINNING, GameStep.DRAW_STEP, emptyActiveLibrary = true)

        val actual = engine.resolveRequiredEntries(game)

        assertIs<PlayerLostEvent>(actual.log[0])
        assertIs<PlayerWonEvent>(actual.log[1])
    }

    @Test
    fun replayingTheSamePlayerInputsRegeneratesTheSameDerivedTrace() {
        val inputs = listOf(
            actionByPlayer { player = 0; action = passPriority() },
            actionByPlayer { player = 1; action = passPriority() }
        )

        val firstReplay = inputs.fold(testGame(GamePhase.BEGINNING, GameStep.UPKEEP)) { current, input ->
            engine.performAction(current, input)
        }
        val secondReplay = inputs.fold(testGame(GamePhase.BEGINNING, GameStep.UPKEEP)) { current, input ->
            engine.performAction(current, input)
        }

        assertEquals(firstReplay.log, secondReplay.log)
    }

    @Test
    fun validatesThePlayerActorForEveryPlayerActionTypeBeforeLoggingIt() {
        assertPlayerActionFails(
            testGame(GamePhase.BEGINNING, GameStep.UPKEEP),
            actionByPlayer { player = 1; action = passPriority() },
            "Player 0 must pass priority next."
        )
        assertPlayerActionFails(
            testGame(GamePhase.MAIN_PHASE_1, null),
            actionByPlayer { player = 1; action = play(handCard(0)) },
            "Only the active player can play a card."
        )
        assertPlayerActionFails(
            testGame(GamePhase.MAIN_PHASE_1, null),
            actionByPlayer { player = 1; action = cast(handCard(0)) },
            "Only the active player can cast a spell."
        )
        val spellBeingCast = engine.performAction(
            testGame(GamePhase.MAIN_PHASE_1, null, handStartsWithSpell = true),
            actionByPlayer { player = 0; action = cast(handCard(0)) }
        )
        assertPlayerActionFails(
            spellBeingCast,
            actionByPlayer { player = 1; action = tap(0) },
            "Player 0 must pay for the spell being cast."
        )
        val cleanupGame = testGame(GamePhase.ENDING, GameStep.CLEANUP).let { game ->
            val activePlayer = game.gameState.player[0]
            game.update(
                gameState = game.gameState.update(
                    players = game.gameState.player.mapIndexed { index, player ->
                        if (index == 0) {
                            player.update(
                                hand = player.hand.update(
                                    cards = List(8) { activePlayer.hand.cards[it % activePlayer.hand.cards.size] }
                                )
                            )
                        } else {
                            player
                        }
                    }
                )
            )
        }
        assertPlayerActionFails(
            cleanupGame,
            actionByPlayer { player = 1; action = discardCards(emptyList()) },
            "Only the active player can discard during cleanup."
        )
    }

    @Test
    fun rejectsPlayerActionsOutsideTheirLegalTurnStateOrPriorityWindow() {
        assertPlayerActionFails(
            cleanupGameWithEightCards(),
            actionByPlayer { player = 0; action = passPriority() },
            "Pass priority actions are not supported during ENDING, CLEANUP."
        )
        val priorityMissing = testGame(GamePhase.BEGINNING, GameStep.UPKEEP).update(
            gameState = testGame(GamePhase.BEGINNING, GameStep.UPKEEP).gameState.update(playerWithPriority = null)
        )
        assertPlayerActionFails(
            priorityMissing,
            actionByPlayer { player = 0; action = passPriority() },
            "Player with priority is required while priority actions are valid."
        )
        assertPlayerActionFails(
            testGame(GamePhase.BEGINNING, GameStep.UPKEEP),
            actionByPlayer { player = 0; action = play(handCard(0)) },
            "Play actions are only supported during a main phase."
        )
        assertPlayerActionFails(
            testGame(GamePhase.BEGINNING, GameStep.UPKEEP),
            actionByPlayer { player = 0; action = cast(handCard(0)) },
            "Cast actions are only supported during a main phase."
        )
        val otherPriority = testGame(GamePhase.MAIN_PHASE_1, null).withPlayerWithPriority(1)
        assertPlayerActionFails(
            otherPriority,
            actionByPlayer { player = 0; action = play(handCard(0)) },
            "The active player must have priority to play a card."
        )
        assertPlayerActionFails(
            otherPriority,
            actionByPlayer { player = 0; action = cast(handCard(0)) },
            "The active player must have priority to cast a spell."
        )
        assertPlayerActionFails(
            testGame(GamePhase.MAIN_PHASE_1, null),
            actionByPlayer { player = 2; action = passPriority() },
            "Unknown player index: 2."
        )
    }

    @Test
    fun rejectsInvalidCardChoicesAndResourceLimits() {
        val mainPhase = testGame(GamePhase.MAIN_PHASE_1, null)
        assertPlayerActionFails(
            mainPhase,
            actionByPlayer { player = 0; action = play(handCard(2)) },
            "Hand card index must be in range 0..1."
        )
        assertPlayerActionFails(
            mainPhase,
            actionByPlayer { player = 0; action = play(handCard(1)) },
            "Only land cards can be played."
        )
        assertPlayerActionFails(
            mainPhase.withPlayer(0) { it.update(landsPlayedThisTurn = 1) },
            actionByPlayer { player = 0; action = play(handCard(0)) },
            "A player can play no more than one land each turn."
        )
        assertPlayerActionFails(
            mainPhase,
            actionByPlayer { player = 0; action = cast(handCard(0)) },
            "Only spell cards can be cast."
        )
        val spellGame = testGame(GamePhase.MAIN_PHASE_1, null, handStartsWithSpell = true)
        assertPlayerActionFails(
            spellGame,
            actionByPlayer { player = 0; action = cast(handCard(2)) },
            "Hand card index must be in range 0..1."
        )
        assertPlayerActionFails(
            spellGame.withActiveHandCardDefinition(0) { it.update(manaCost = null) },
            actionByPlayer { player = 0; action = cast(handCard(0)) },
            "A card without a mana cost cannot be cast."
        )
        assertPlayerActionFails(
            spellGame.withActiveHandCardDefinition(0) { it.update(manaCost = listOf(R)) },
            actionByPlayer { player = 0; action = cast(handCard(0)) },
            "Spell mana cost cannot be paid."
        )
    }

    @Test
    fun rejectsInvalidManaPaymentsAndRequiresPaymentBeforeMoreInput() {
        val spellGame = testGame(GamePhase.MAIN_PHASE_1, null, handStartsWithSpell = true)
        assertPlayerActionFails(
            spellGame,
            actionByPlayer { player = 0; action = tap(0) },
            "Tap actions are only supported while casting a spell."
        )
        val afterCast = engine.performAction(spellGame, actionByPlayer { player = 0; action = cast(handCard(0)) })
        assertPlayerActionFails(
            afterCast,
            actionByPlayer { player = 0; action = passPriority() },
            "A spell is being cast and its mana cost must be paid next."
        )
        assertPlayerActionFails(
            afterCast,
            actionByPlayer { player = 0; action = tap() },
            "Tap must specify exactly 1 land(s) to pay the mana cost."
        )
        assertPlayerActionFails(
            afterCast,
            actionByPlayer { player = 0; action = tap(1) },
            "Tap permanent indexes must be in range 0..0."
        )
        assertPlayerActionFails(
            afterCast.withPlayer(0) { player ->
                player.update(
                    battlefield = player.battlefield.update(
                        permanents = player.battlefield.permanents.map { it.update(tapped = true) }
                    )
                )
            },
            actionByPlayer { player = 0; action = tap(0) },
            "Tap can only use untapped permanents to pay a mana cost."
        )
        val twoManaSpell = engine.performAction(
            spellGame
                .withSecondUntappedBattlefieldPermanent()
                .withActiveHandCardDefinition(0) { it.update(manaCost = listOf(M2)) },
            actionByPlayer { player = 0; action = cast(handCard(0)) }
        )
        assertPlayerActionFails(
            twoManaSpell,
            actionByPlayer { player = 0; action = tap(0, 0) },
            "Tap cannot specify the same permanent more than once."
        )
        val redSpell = afterCast.withPlayer(0) { player ->
            player.update(
                stack = player.stack.update(
                    spells = player.stack.spells.map { spell ->
                        Spell(
                            spell.card.update(
                                definition = spell.card.definition.update(manaCost = listOf(R))
                            ),
                            spell.id
                        )
                    }
                )
            )
        }
        assertPlayerActionFails(
            redSpell,
            actionByPlayer { player = 0; action = tap(0) },
            "Tapped lands do not pay the spell mana cost."
        )
    }

    @Test
    fun cleanupDiscardsSelectedCardsThenStartsTheNextTurn() {
        val game = cleanupGameWithEightCards()
        val firstDiscard = game.gameState.player[0].hand.cards[0]
        val secondDiscard = game.gameState.player[0].hand.cards[7]

        val actual = engine.performAction(
            game,
            actionByPlayer { player = 0; action = discardCards(listOf(0, 7)) }
        )

        assertEquals(7, actual.gameState.player[0].hand.cards.size)
        assertEquals(listOf(firstDiscard, secondDiscard), actual.gameState.player[0].graveyard.cards)
        assertEquals(1, actual.gameState.activePlayer)
        assertEquals(GamePhase.BEGINNING, actual.gameState.phase)
        assertEquals(GameStep.UPKEEP, actual.gameState.step)
    }

    @Test
    fun nextTurnResetsLandPlaysAndGameOverRejectsFurtherPlayerInput() {
        val endStep = testGame(GamePhase.ENDING, GameStep.END_STEP)
            .withPlayer(0) { it.update(landsPlayedThisTurn = 1) }
            .withPlayer(1) { it.update(landsPlayedThisTurn = 1) }
        val afterFirstPass = engine.performAction(endStep, actionByPlayer { player = 0; action = passPriority() })

        val nextTurn = engine.performAction(afterFirstPass, actionByPlayer { player = 1; action = passPriority() })

        assertEquals(1, nextTurn.gameState.activePlayer)
        assertEquals(0, nextTurn.gameState.player[0].landsPlayedThisTurn)
        assertEquals(0, nextTurn.gameState.player[1].landsPlayedThisTurn)

        val gameOver = engine.resolveRequiredEntries(
            testGame(GamePhase.BEGINNING, GameStep.DRAW_STEP, emptyActiveLibrary = true)
        )
        assertPlayerActionFails(
            gameOver,
            actionByPlayer { player = 0; action = passPriority() },
            "The game is over; no actions are valid."
        )
    }

    private fun assertPlayerActionFails(
        game: Game,
        action: PlayerAction,
        message: String
    ) {
        val logBeforeAction = game.log
        assertEquals(
            message,
            assertFailsWith<IllegalArgumentException> { engine.performAction(game, action) }.message
        )
        assertEquals(logBeforeAction, game.log)
    }

    private fun Game.withPlayer(
        index: Int,
        update: (com.ayaziangames.mtg.model.PlayerState) -> com.ayaziangames.mtg.model.PlayerState
    ): Game =
        update(
            gameState = gameState.update(
                players = gameState.player.mapIndexed { playerIndex, player ->
                    if (playerIndex == index) update(player) else player
                }
            )
        )

    private fun Game.withPlayerWithPriority(index: Int): Game =
        update(gameState = gameState.update(playerWithPriority = index))

    private fun Game.withActiveHandCardDefinition(
        handCardIndex: Int,
        updateDefinition: (com.ayaziangames.mtg.model.CardDefinition) -> com.ayaziangames.mtg.model.CardDefinition
    ): Game = withPlayer(gameState.activePlayer) { player ->
        val previousCard = player.hand.cards[handCardIndex]
        val replacement = previousCard.update(
            definition = updateDefinition(previousCard.definition)
        )
        player.update(
            deck = player.deck.map { card ->
                if (card.id == previousCard.id) replacement else card
            },
            hand = player.hand.update(
                cards = player.hand.cards.mapIndexed { index, card ->
                    if (index == handCardIndex) replacement else card
                }
            )
        )
    }

    private fun Game.withSecondUntappedBattlefieldPermanent(): Game = withPlayer(gameState.activePlayer) { player ->
        player.update(
            battlefield = player.battlefield.update(
                permanents = player.battlefield.permanents + com.ayaziangames.mtg.model.Permanent(
                    player.hand.cards[1],
                    tapped = false
                )
            )
        )
    }

    private fun cleanupGameWithEightCards(): Game =
        testGame(GamePhase.ENDING, GameStep.CLEANUP).let { game ->
            val activePlayer = game.gameState.player[0]
            game.withPlayer(0) { player ->
                player.update(
                    library = player.library.update(cards = player.library.cards.drop(7)),
                    hand = player.hand.update(
                        cards = player.hand.cards + activePlayer.library.cards.take(7)
                    )
                )
            }
        }

    private fun testGame(
        phase: GamePhase,
        step: GameStep?,
        tappedFirstPermanent: Boolean = false,
        handStartsWithSpell: Boolean = false,
        emptyActiveLibrary: Boolean = false
    ): Game = game {
        availableCards = cardDatabase {
            name = "test"
            cardDefinitions = listOf(
                cardDefinition {
                    name = "Forest"
                    superTypes = listOf(Basic)
                    types = listOf(Land)
                    subTypes = listOf(Forest)
                },
                cardDefinition {
                    name = "Bear"
                    types = listOf(Creature)
                    manaCost = listOf(M1)
                    power = 2
                    toughness = 2
                }
            )
        }
        state = gameState {
            players = listOf(
                player {
                    deck = listOf(
                        card("Forest"), card("Bear"), card("Forest"), card("Bear"), card("Forest"),
                        card("Bear"), card("Forest"), card("Bear"), card("Forest"), card("Bear")
                    )
                    library = if (emptyActiveLibrary) emptyList() else (3..9).map(::deckCard)
                    hand = if (handStartsWithSpell) {
                        listOf(deckCard(1), deckCard(2))
                    } else {
                        listOf(deckCard(0), deckCard(1))
                    }
                    battlefield = listOf(permanent {
                        card = if (handStartsWithSpell) deckCard(0) else deckCard(2)
                        tapped = tappedFirstPermanent
                    })
                    graveyard = if (emptyActiveLibrary) (3..9).map(::deckCard) else emptyList()
                    life = 20
                },
                player {
                    deck = listOf(card("Forest"), card("Bear"))
                    library = listOf(deckCard(1))
                    hand = emptyList()
                    battlefield = listOf(permanent { card = deckCard(0); tapped = false })
                    life = 20
                }
            )
            activePlayer = 0
            this.phase = phase
            this.step = step
        }
    }
}
