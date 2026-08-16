package com.ayaziangames.mtg.engine

import com.ayaziangames.mtg.model.BasicLandType
import com.ayaziangames.mtg.model.Card
import com.ayaziangames.mtg.model.CardReference
import com.ayaziangames.mtg.model.CastCommand
import com.ayaziangames.mtg.model.CastSpellAction
import com.ayaziangames.mtg.model.DiscardCardsAction
import com.ayaziangames.mtg.model.DiscardCardsCommand
import com.ayaziangames.mtg.model.DrawCardsAction
import com.ayaziangames.mtg.model.Forest
import com.ayaziangames.mtg.model.Game
import com.ayaziangames.mtg.model.GameAction
import com.ayaziangames.mtg.model.GameEvent
import com.ayaziangames.mtg.model.GameObjectId
import com.ayaziangames.mtg.model.GamePhase
import com.ayaziangames.mtg.model.GameState
import com.ayaziangames.mtg.model.GameStep
import com.ayaziangames.mtg.model.Island
import com.ayaziangames.mtg.model.Land
import com.ayaziangames.mtg.model.LoggedGameEntry
import com.ayaziangames.mtg.model.ManaSymbol
import com.ayaziangames.mtg.model.Mountain
import com.ayaziangames.mtg.model.PassPriorityCommand
import com.ayaziangames.mtg.model.Permanent
import com.ayaziangames.mtg.model.PermanentReference
import com.ayaziangames.mtg.model.Plains
import com.ayaziangames.mtg.model.PlayCommand
import com.ayaziangames.mtg.model.PlayLandAction
import com.ayaziangames.mtg.model.PlayerAction
import com.ayaziangames.mtg.model.PlayerLostEvent
import com.ayaziangames.mtg.model.PlayerReference
import com.ayaziangames.mtg.model.PlayerState
import com.ayaziangames.mtg.model.PlayerWonEvent
import com.ayaziangames.mtg.model.PriorityChangedEvent
import com.ayaziangames.mtg.model.ResolveSpellAction
import com.ayaziangames.mtg.model.Spell
import com.ayaziangames.mtg.model.SpellReference
import com.ayaziangames.mtg.model.Swamp
import com.ayaziangames.mtg.model.TapCommand
import com.ayaziangames.mtg.model.TapPermanentsAction
import com.ayaziangames.mtg.model.TurnStateAdvancedEvent
import com.ayaziangames.mtg.model.UntapPermanentsAction
import com.ayaziangames.mtg.model.WinLossState

class MtgEngine {
    fun performAction(game: Game, action: PlayerAction): Game {
        val readyGame = resolveRequiredEntries(game)
        require(!readyGame.gameState.isGameOver()) { "The game is over; no actions are valid." }
        readyGame.validatePlayerAction(action)

        val afterPlayerAction = readyGame.append(action)
        val afterInput = when (val command = action.command) {
            is TapCommand -> afterPlayerAction.applyGameAction(
                TapPermanentsAction(
                    afterPlayerAction.playerReference(action.playerIndex),
                    afterPlayerAction.permanentReferences(action.playerIndex, command.permanentIndexes)
                )
            )
            PassPriorityCommand -> afterPlayerAction.passPriority(action.playerIndex)
            is PlayCommand -> afterPlayerAction.applyNewGameAction { id ->
                PlayLandAction(
                    afterPlayerAction.playerReference(action.playerIndex),
                    afterPlayerAction.handCardReference(action.playerIndex, command.handCard.index),
                    PermanentReference(id)
                )
            }
            is CastCommand -> afterPlayerAction.applyNewGameAction { id ->
                CastSpellAction(
                    afterPlayerAction.playerReference(action.playerIndex),
                    afterPlayerAction.handCardReference(action.playerIndex, command.handCard.index),
                    SpellReference(id)
                )
            }
            is DiscardCardsCommand -> afterPlayerAction.applyGameAction(
                DiscardCardsAction(
                    afterPlayerAction.playerReference(action.playerIndex),
                    afterPlayerAction.handCardReferences(action.playerIndex, command.cardIndexes)
                )
            )
        }
        return resolveRequiredEntries(afterInput)
    }

    fun resolveRequiredEntries(game: Game): Game {
        var resolved = game
        while (!resolved.gameState.isGameOver()) {
            val state = resolved.gameState
            when {
                state.phase == GamePhase.BEGINNING && state.step == GameStep.UNTAP_STEP -> {
                    resolved = resolved.applyGameAction(
                        UntapPermanentsAction(
                            resolved.activePlayerReference(),
                            state.player[state.activePlayer].battlefield.permanents
                                .filter { it.tapped }
                                .map { PermanentReference(it.id) }
                        )
                    )
                    resolved = resolved.applyGameEvent(resolved.nextTurnStateEvent())
                }
                state.phase == GamePhase.BEGINNING && state.step == GameStep.DRAW_STEP -> {
                    val player = state.player[state.activePlayer]
                    if (player.library.cards.isEmpty()) {
                        resolved = resolved.applyGameEvent(PlayerLostEvent(resolved.activePlayerReference()))
                        resolved = resolved.assignWinnerIfNeeded()
                    } else {
                        resolved = resolved.applyGameAction(
                            DrawCardsAction(
                                resolved.activePlayerReference(),
                                listOf(CardReference(player.library.cards.first().id))
                            )
                        )
                        resolved = resolved.applyGameEvent(resolved.nextTurnStateEvent())
                    }
                }
                state.phase == GamePhase.ENDING && state.step == GameStep.CLEANUP &&
                    state.player[state.activePlayer].hand.cards.size <= 7 -> {
                    resolved = resolved.applyGameEvent(resolved.nextTurnStateEvent())
                }
                else -> return resolved
            }
        }
        return resolved
    }

    private fun Game.passPriority(playerIndex: Int): Game {
        val expectedPlayer = requireNotNull(gameState.playerWithPriority)
        return if (expectedPlayer == gameState.playerBeforeActive()) {
            applyGameEvent(nextTurnStateEvent())
        } else {
            applyGameEvent(PriorityChangedEvent(playerReference(gameState.nextPlayerAfter(expectedPlayer))))
        }
    }

    private fun Game.applyNewGameAction(create: (GameObjectId) -> GameAction): Game {
        val id = GameObjectId(nextGameObjectId)
        return applyGameAction(create(id)).update(nextGameObjectId = nextGameObjectId + 1)
    }

    private fun Game.applyGameAction(action: GameAction): Game {
        val afterAction = when (action) {
            is UntapPermanentsAction -> untap(action)
            is DrawCardsAction -> draw(action)
            is PlayLandAction -> playLand(action)
            is CastSpellAction -> castSpell(action)
            is TapPermanentsAction -> tap(action)
            is ResolveSpellAction -> resolveSpell(action)
            is DiscardCardsAction -> discard(action)
        }
        val loggedAction = afterAction.append(action)
        return if (action is TapPermanentsAction) {
            val spell = loggedAction.gameState.player[loggedAction.playerIndex(action.controller)].stack.spells.single()
            loggedAction.applyNewGameAction { id ->
                ResolveSpellAction(action.controller, SpellReference(spell.id), PermanentReference(id))
            }
        } else {
            loggedAction
        }
    }

    private fun Game.applyGameEvent(event: GameEvent): Game {
        val afterEvent = when (event) {
            is PriorityChangedEvent -> update(
                gameState = gameState.update(playerWithPriority = playerIndex(event.player))
            )
            is TurnStateAdvancedEvent -> advanceTurnState(event)
            is PlayerLostEvent -> lose(event)
            is PlayerWonEvent -> win(event)
        }
        return afterEvent.append(event)
    }

    private fun Game.untap(action: UntapPermanentsAction): Game {
        val controllerIndex = playerIndex(action.controller)
        require(gameState.phase == GamePhase.BEGINNING && gameState.step == GameStep.UNTAP_STEP) {
            "Untap actions are only supported during the untap step."
        }
        val player = gameState.player[controllerIndex]
        val expected = player.battlefield.permanents.filter { it.tapped }.map { PermanentReference(it.id) }
        require(action.permanents == expected) {
            "Untap must specify all tapped permanents in battlefield order: $expected."
        }
        val ids = action.permanents.map { it.id }.toSet()
        return updatePlayer(controllerIndex) { it.update(
            battlefield = it.battlefield.update(permanents = it.battlefield.permanents.map { permanent ->
                if (permanent.id in ids) permanent.update(tapped = false) else permanent
            })
        ) }
    }

    private fun Game.draw(action: DrawCardsAction): Game {
        val controllerIndex = playerIndex(action.controller)
        require(gameState.phase == GamePhase.BEGINNING && gameState.step == GameStep.DRAW_STEP) {
            "Draw actions are only supported during the draw step."
        }
        val player = gameState.player[controllerIndex]
        val expected = player.library.cards.take(action.cards.size).map { CardReference(it.id) }
        require(action.cards.isNotEmpty() && action.cards == expected) {
            "Draw must specify the top card or cards of the library."
        }
        return updatePlayer(controllerIndex) { it.update(
            library = it.library.update(cards = it.library.cards.drop(action.cards.size)),
            hand = it.hand.update(cards = it.hand.cards + player.library.cards.take(action.cards.size))
        ) }
    }

    private fun Game.playLand(action: PlayLandAction): Game {
        val controllerIndex = playerIndex(action.controller)
        require(gameState.phase in setOf(GamePhase.MAIN_PHASE_1, GamePhase.MAIN_PHASE_2)) {
            "Play actions are only supported during a main phase."
        }
        require(gameState.playerWithPriority == controllerIndex) {
            "The active player must have priority to play a card."
        }
        val player = gameState.player[controllerIndex]
        val card = player.cardInHand(action.card)
        require(player.landsPlayedThisTurn == 0) { "A player can play no more than one land each turn." }
        require(Land in card.types) { "Only land cards can be played." }
        return updatePlayer(controllerIndex) { it.update(
            hand = it.hand.update(cards = it.hand.cards.filterNot { handCard -> handCard.id == card.id }),
            battlefield = it.battlefield.update(
                permanents = it.battlefield.permanents + Permanent(card, false, action.permanent.id)
            ),
            landsPlayedThisTurn = it.landsPlayedThisTurn + 1
        ) }
    }

    private fun Game.castSpell(action: CastSpellAction): Game {
        val controllerIndex = playerIndex(action.controller)
        require(gameState.phase in setOf(GamePhase.MAIN_PHASE_1, GamePhase.MAIN_PHASE_2)) {
            "Cast actions are only supported during a main phase."
        }
        require(gameState.playerWithPriority == controllerIndex) {
            "The active player must have priority to cast a spell."
        }
        val player = gameState.player[controllerIndex]
        val card = player.cardInHand(action.card)
        require(card.types.any { it != Land }) { "Only spell cards can be cast." }
        val manaCost = requireNotNull(card.manaCost) { "A card without a mana cost cannot be cast." }
        require(player.untappedLands().toManaPool().canPay(manaCost)) { "Spell mana cost cannot be paid." }
        return updatePlayer(controllerIndex) { it.update(
            hand = it.hand.update(cards = it.hand.cards.filterNot { handCard -> handCard.id == card.id }),
            stack = it.stack.update(spells = listOf(Spell(card, action.spell.id)))
        ) }
    }

    private fun Game.tap(action: TapPermanentsAction): Game {
        val controllerIndex = playerIndex(action.controller)
        val player = gameState.player[controllerIndex]
        require(player.stack.spells.size == 1) { "Tap actions are only supported while casting a spell." }
        val spell = player.stack.spells.single()
        val manaCost = requireNotNull(spell.card.manaCost) { "Spell mana cost cannot be paid." }
        val requiredLandCount = requireNotNull(manaCost.requiredLandCount()) { "Spell mana cost cannot be paid." }
        require(action.permanents.size == requiredLandCount) {
            "Tap must specify exactly $requiredLandCount land(s) to pay the mana cost."
        }
        require(action.permanents.map { it.id }.toSet().size == action.permanents.size) {
            "Tap cannot specify the same permanent more than once."
        }
        val permanents = action.permanents.map { player.permanent(it) }
        require(permanents.all { Land in it.types }) { "Tap can only use land permanents to pay a mana cost." }
        require(permanents.all { !it.tapped }) { "Tap can only use untapped permanents to pay a mana cost." }
        require(permanents.toManaPool().canPay(manaCost)) { "Tapped lands do not pay the spell mana cost." }
        val ids = permanents.map { it.id }.toSet()
        return updatePlayer(controllerIndex) { it.update(
            battlefield = it.battlefield.update(permanents = it.battlefield.permanents.map { permanent ->
                if (permanent.id in ids) permanent.update(tapped = true) else permanent
            })
        ) }
    }

    private fun Game.resolveSpell(action: ResolveSpellAction): Game {
        val controllerIndex = playerIndex(action.controller)
        val player = gameState.player[controllerIndex]
        val spell = player.stack.spells.singleOrNull { it.id == action.spell.id }
            ?: error("Spell ${action.spell.id.value} is not on the stack.")
        return updatePlayer(controllerIndex) { it.update(
            stack = it.stack.update(spells = it.stack.spells.filterNot { stackSpell -> stackSpell.id == spell.id }),
            battlefield = it.battlefield.update(
                permanents = it.battlefield.permanents + Permanent(spell.card, false, action.permanent.id)
            )
        ) }
    }

    private fun Game.discard(action: DiscardCardsAction): Game {
        val controllerIndex = playerIndex(action.controller)
        require(gameState.phase == GamePhase.ENDING && gameState.step == GameStep.CLEANUP) {
            "Discard actions are only supported during cleanup."
        }
        val player = gameState.player[controllerIndex]
        val expectedCount = player.hand.cards.size - 7
        require(expectedCount > 0) { "Discard is only valid when the active player has more than 7 cards in hand." }
        require(action.cards.size == expectedCount) { "Cleanup discard must specify exactly $expectedCount card(s)." }
        require(action.cards.map { it.id }.toSet().size == action.cards.size) {
            "Cleanup discard cannot specify the same card more than once."
        }
        val cards = action.cards.map { player.cardInHand(it) }
        val ids = cards.map { it.id }.toSet()
        return updatePlayer(controllerIndex) { it.update(
            hand = it.hand.update(cards = it.hand.cards.filterNot { handCard -> handCard.id in ids }),
            graveyard = it.graveyard.update(cards = it.graveyard.cards + cards)
        ) }.applyGameEvent(nextTurnStateEvent())
    }

    private fun Game.advanceTurnState(event: TurnStateAdvancedEvent): Game {
        val expected = nextTurnStateEvent()
        require(event == expected) { "Turn state event must advance to the next legal turn state." }
        val isNewTurn = gameState.currentTurnState().next() == null
        val players = if (isNewTurn) gameState.player.map { it.update(landsPlayedThisTurn = 0) } else gameState.player
        return update(gameState = gameState.update(
            players = players,
            activePlayer = playerIndex(event.activePlayer),
            phase = event.phase,
            step = event.step,
            playerWithPriority = event.playerWithPriority?.let { playerIndex(it) }
        ))
    }

    private fun Game.lose(event: PlayerLostEvent): Game {
        val index = playerIndex(event.player)
        return updatePlayer(index) { it.update(winLossState = WinLossState.PLAYER_LOST) }
    }

    private fun Game.win(event: PlayerWonEvent): Game =
        updatePlayer(playerIndex(event.player)) { it.update(winLossState = WinLossState.PLAYER_WON) }

    private fun Game.assignWinnerIfNeeded(): Game {
        val remaining = gameState.player.filter { it.winLossState != WinLossState.PLAYER_LOST }
        return if (remaining.size == 1) applyGameEvent(PlayerWonEvent(PlayerReference(remaining.single().id))) else this
    }

    private fun Game.nextTurnStateEvent(): TurnStateAdvancedEvent {
        val next = gameState.currentTurnState().next()
        return if (next == null) {
            val nextPlayer = gameState.nextPlayerAfter(gameState.activePlayer)
            TurnStateAdvancedEvent(playerReference(nextPlayer), GamePhase.BEGINNING, GameStep.UNTAP_STEP, null)
        } else {
            val priority = if (next in priorityTurnStates) playerReference(gameState.activePlayer) else null
            TurnStateAdvancedEvent(activePlayerReference(), next.phase, next.step, priority)
        }
    }

    private fun Game.append(entry: LoggedGameEntry): Game = update(log = log + entry)

    private fun Game.updatePlayer(index: Int, update: (PlayerState) -> PlayerState): Game =
        update(
            gameState = gameState.update(
                players = gameState.player.replaceAt(index, update(gameState.player[index]))
            )
        )

    private fun Game.activePlayerReference(): PlayerReference = playerReference(gameState.activePlayer)

    private fun Game.playerReference(index: Int): PlayerReference = PlayerReference(gameState.player[index].id)

    private fun Game.playerIndex(reference: PlayerReference): Int =
        gameState.player.indexOfFirst { it.id == reference.id }.also { index ->
            require(index >= 0) { "Unknown player ${reference.id.value}." }
        }

    private fun Game.validatePlayerAction(action: PlayerAction) {
        require(action.playerIndex in gameState.player.indices) { "Unknown player index: ${action.playerIndex}." }
        require(!gameState.hasSpellBeingCast() || action.command is TapCommand) {
            "A spell is being cast and its mana cost must be paid next."
        }
        when (action.command) {
            PassPriorityCommand -> {
                require(gameState.currentTurnState() in priorityTurnStates) {
                    "Pass priority actions are not supported during " +
                        "${gameState.phase.name}${gameState.step?.let { ", ${it.name}" } ?: ""}."
                }
                val expectedPlayer = requireNotNull(gameState.playerWithPriority) {
                    "Player with priority is required while priority actions are valid."
                }
                require(action.playerIndex == expectedPlayer) { "Player $expectedPlayer must pass priority next." }
            }
            is PlayCommand -> {
                require(action.playerIndex == gameState.activePlayer) { "Only the active player can play a card." }
                require(gameState.phase in setOf(GamePhase.MAIN_PHASE_1, GamePhase.MAIN_PHASE_2)) {
                    "Play actions are only supported during a main phase."
                }
                require(gameState.playerWithPriority == action.playerIndex) {
                    "The active player must have priority to play a card."
                }
            }
            is CastCommand -> {
                require(action.playerIndex == gameState.activePlayer) { "Only the active player can cast a spell." }
                require(gameState.phase in setOf(GamePhase.MAIN_PHASE_1, GamePhase.MAIN_PHASE_2)) {
                    "Cast actions are only supported during a main phase."
                }
                require(gameState.playerWithPriority == action.playerIndex) {
                    "The active player must have priority to cast a spell."
                }
            }
            is TapCommand -> {
                val payingPlayer = gameState.player.indexOfFirst { it.stack.spells.isNotEmpty() }
                require(payingPlayer >= 0) { "Tap actions are only supported while casting a spell." }
                require(action.playerIndex == payingPlayer) {
                    "Player $payingPlayer must pay for the spell being cast."
                }
            }
            is DiscardCardsCommand -> {
                require(action.playerIndex == gameState.activePlayer) {
                    "Only the active player can discard during cleanup."
                }
                require(gameState.phase == GamePhase.ENDING && gameState.step == GameStep.CLEANUP) {
                    "Discard actions are only supported during cleanup."
                }
            }
        }
    }

    private fun Game.handCardReference(playerIndex: Int, index: Int): CardReference {
        val player = gameState.player.getOrNull(playerIndex) ?: error("Unknown player index: $playerIndex.")
        require(index in player.hand.cards.indices) {
            "Hand card index must be in range 0..${player.hand.cards.lastIndex}."
        }
        return CardReference(player.hand.cards[index].id)
    }

    private fun Game.handCardReferences(playerIndex: Int, indexes: List<Int>): List<CardReference> =
        indexes.map { handCardReference(playerIndex, it) }

    private fun Game.permanentReferences(playerIndex: Int, indexes: List<Int>): List<PermanentReference> {
        val player = gameState.player.getOrNull(playerIndex) ?: error("Unknown player index: $playerIndex.")
        require(indexes.all { it in player.battlefield.permanents.indices }) {
            "Tap permanent indexes must be in range 0..${player.battlefield.permanents.lastIndex}."
        }
        return indexes.map { PermanentReference(player.battlefield.permanents[it].id) }
    }

    private fun PlayerState.cardInHand(reference: CardReference): Card =
        hand.cards.singleOrNull { it.id == reference.id } ?: error("Card ${reference.id.value} is not in hand.")

    private fun PlayerState.permanent(reference: PermanentReference): Permanent =
        battlefield.permanents.singleOrNull { it.id == reference.id }
            ?: error("Permanent ${reference.id.value} is not on the battlefield.")

    private fun GameState.currentTurnState(): TurnState = TurnState(phase, step)

    private fun TurnState.next(): TurnState? {
        val currentIndex = turnStates.indexOf(this)
        require(currentIndex >= 0) {
            "Unknown turn state: ${phase.name}${step?.let { ", ${it.name}" } ?: ""}."
        }
        return turnStates.getOrNull(currentIndex + 1)
    }

    private fun GameState.nextPlayerAfter(index: Int): Int = (index + 1) % player.size

    private fun GameState.playerBeforeActive(): Int = (activePlayer + player.size - 1) % player.size

    private fun GameState.isGameOver(): Boolean = player.all { it.winLossState != null }

    private fun GameState.hasSpellBeingCast(): Boolean = player.any { it.stack.spells.isNotEmpty() }

    private fun PlayerState.untappedLands(): List<Permanent> =
        battlefield.permanents.filter { Land in it.types && !it.tapped }

    private fun <T> List<T>.replaceAt(index: Int, value: T): List<T> =
        mapIndexed { current, item -> if (current == index) value else item }

    private fun List<Permanent>.toManaPool(): ManaPool = fold(ManaPool()) { pool, permanent -> pool.add(permanent) }
    private fun ManaSymbol.genericCost(): Int? =
        when (this) {
            ManaSymbol.M1 -> 1
            ManaSymbol.M2 -> 2
            ManaSymbol.M3 -> 3
            ManaSymbol.M4 -> 4
            ManaSymbol.M5 -> 5
            ManaSymbol.M6 -> 6
            ManaSymbol.M7 -> 7
            ManaSymbol.M8 -> 8
            ManaSymbol.M9 -> 9
            ManaSymbol.W,
            ManaSymbol.U,
            ManaSymbol.B,
            ManaSymbol.R,
            ManaSymbol.G,
            ManaSymbol.C -> 0
            else -> null
        }

    private fun List<ManaSymbol>.requiredLandCount(): Int? {
        var total = 0
        for (symbol in this) {
            total += when (symbol) {
                ManaSymbol.W,
                ManaSymbol.U,
                ManaSymbol.B,
                ManaSymbol.R,
                ManaSymbol.G,
                ManaSymbol.C -> 1
                else -> symbol.genericCost() ?: return null
            }
        }
        return total
    }

    private data class ManaPool(
        val white: Int = 0,
        val blue: Int = 0,
        val black: Int = 0,
        val red: Int = 0,
        val green: Int = 0,
        val colorless: Int = 0
    ) {
        fun add(permanent: Permanent): ManaPool =
            when (permanent.subTypes.filterIsInstance<BasicLandType>().firstOrNull()) {
                Plains -> copy(white = white + 1)
                Island -> copy(blue = blue + 1)
                Swamp -> copy(black = black + 1)
                Mountain -> copy(red = red + 1)
                Forest -> copy(green = green + 1)
                else -> copy(colorless = colorless + 1)
            }

        fun canPay(cost: List<ManaSymbol>): Boolean {
            var remaining = this
            var generic = 0
            for (symbol in cost) {
                remaining = when (symbol) {
                    ManaSymbol.W ->
                        if (remaining.white > 0) remaining.copy(white = remaining.white - 1) else return false
                    ManaSymbol.U ->
                        if (remaining.blue > 0) remaining.copy(blue = remaining.blue - 1) else return false
                    ManaSymbol.B ->
                        if (remaining.black > 0) remaining.copy(black = remaining.black - 1) else return false
                    ManaSymbol.R ->
                        if (remaining.red > 0) remaining.copy(red = remaining.red - 1) else return false
                    ManaSymbol.G ->
                        if (remaining.green > 0) remaining.copy(green = remaining.green - 1) else return false
                    ManaSymbol.C ->
                        if (remaining.colorless > 0) {
                            remaining.copy(colorless = remaining.colorless - 1)
                        } else {
                            return false
                        }
                    else -> {
                        generic += genericManaCost(symbol) ?: return false
                        remaining
                    }
                }
            }
            return remaining.white + remaining.blue + remaining.black + remaining.red +
                remaining.green + remaining.colorless >= generic
        }

        private fun genericManaCost(symbol: ManaSymbol): Int? =
            when (symbol) {
                ManaSymbol.M1 -> 1
                ManaSymbol.M2 -> 2
                ManaSymbol.M3 -> 3
                ManaSymbol.M4 -> 4
                ManaSymbol.M5 -> 5
                ManaSymbol.M6 -> 6
                ManaSymbol.M7 -> 7
                ManaSymbol.M8 -> 8
                ManaSymbol.M9 -> 9
                else -> null
            }
    }

    private data class TurnState(val phase: GamePhase, val step: GameStep?)
    private companion object {
        val turnStates = listOf(
            TurnState(GamePhase.BEGINNING, GameStep.UNTAP_STEP),
            TurnState(GamePhase.BEGINNING, GameStep.UPKEEP),
            TurnState(GamePhase.BEGINNING, GameStep.DRAW_STEP),
            TurnState(GamePhase.MAIN_PHASE_1, null),
            TurnState(GamePhase.COMBAT, GameStep.BEGINNING_OF_COMBAT),
            TurnState(GamePhase.COMBAT, GameStep.DECLARE_ATTACKERS),
            TurnState(GamePhase.COMBAT, GameStep.DECLARE_BLOCKERS),
            TurnState(GamePhase.COMBAT, GameStep.COMBAT_DAMAGE),
            TurnState(GamePhase.COMBAT, GameStep.END_OF_COMBAT),
            TurnState(GamePhase.MAIN_PHASE_2, null),
            TurnState(GamePhase.ENDING, GameStep.END_STEP),
            TurnState(GamePhase.ENDING, GameStep.CLEANUP)
        )

        val priorityTurnStates = setOf(
            TurnState(GamePhase.BEGINNING, GameStep.UPKEEP),
            TurnState(GamePhase.MAIN_PHASE_1, null),
            TurnState(GamePhase.COMBAT, GameStep.BEGINNING_OF_COMBAT),
            TurnState(GamePhase.COMBAT, GameStep.DECLARE_ATTACKERS),
            TurnState(GamePhase.COMBAT, GameStep.DECLARE_BLOCKERS),
            TurnState(GamePhase.COMBAT, GameStep.COMBAT_DAMAGE),
            TurnState(GamePhase.COMBAT, GameStep.END_OF_COMBAT),
            TurnState(GamePhase.MAIN_PHASE_2, null),
            TurnState(GamePhase.ENDING, GameStep.END_STEP)
        )
    }
}

val engine = MtgEngine()
