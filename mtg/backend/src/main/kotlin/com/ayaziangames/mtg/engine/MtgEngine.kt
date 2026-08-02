package com.ayaziangames.mtg.engine

import com.ayaziangames.mtg.model.BasicLandType
import com.ayaziangames.mtg.model.CastCommand
import com.ayaziangames.mtg.model.DiscardCardsCommand
import com.ayaziangames.mtg.model.DrawCommand
import com.ayaziangames.mtg.model.Game
import com.ayaziangames.mtg.model.GamePhase
import com.ayaziangames.mtg.model.GameState
import com.ayaziangames.mtg.model.GameStep
import com.ayaziangames.mtg.model.Forest
import com.ayaziangames.mtg.model.Island
import com.ayaziangames.mtg.model.Land
import com.ayaziangames.mtg.model.ManaSymbol
import com.ayaziangames.mtg.model.Mountain
import com.ayaziangames.mtg.model.PassPriorityCommand
import com.ayaziangames.mtg.model.Permanent
import com.ayaziangames.mtg.model.Plains
import com.ayaziangames.mtg.model.PlayerAction
import com.ayaziangames.mtg.model.PlayerState
import com.ayaziangames.mtg.model.PlayCommand
import com.ayaziangames.mtg.model.Swamp
import com.ayaziangames.mtg.model.TapCommand
import com.ayaziangames.mtg.model.UntapCommand
import com.ayaziangames.mtg.model.WinLossState

class MtgEngine {
    fun performAction(game: Game, action: PlayerAction): Game {
        require(!game.gameState.isGameOver()) {
            "The game is over; no actions are valid."
        }
        if (game.gameState.hasSpellBeingCast()) {
            require(action.command is TapCommand) {
                "A spell is being cast and its mana cost must be paid next."
            }
        }
        val afterCommand = when (val command = action.command) {
            is DrawCommand -> game.drawCards(action.playerIndex, command.count)
            is UntapCommand -> game.untap(action.playerIndex, command.permanentIndexes)
            is TapCommand -> game.tap(action.playerIndex, command.permanentIndexes)
            PassPriorityCommand -> game.passPriority(action.playerIndex)
            is PlayCommand -> game.play(action.playerIndex, command.handCard.index)
            is CastCommand -> game.cast(action.playerIndex, command.handCard.index)
            is DiscardCardsCommand -> game.discardCards(action.playerIndex, command.cardIndexes)
        }
        return afterCommand.update(log = afterCommand.log + action)
    }

    private fun Game.drawCards(playerIndex: Int, count: Int): Game {
        require(playerIndex == gameState.activePlayer) {
            "Only the active player can draw during the draw step."
        }
        require(gameState.phase == GamePhase.BEGINNING && gameState.step == GameStep.DRAW_STEP) {
            "Draw actions are only supported during the draw step."
        }
        require(count == 1) {
            "Draw step draw actions must draw exactly 1 card."
        }

        val drawingPlayer = gameState.player.getOrNull(playerIndex)
            ?: error("Unknown player index: $playerIndex.")
        if (drawingPlayer.library.cards.isEmpty()) {
            return update(gameState = gameState.withPlayerLost(playerIndex)).advanceTurnState()
        }

        val drawnCards = drawingPlayer.library.cards.take(count)
        val updatedPlayer = drawingPlayer.update(
            library = drawingPlayer.library.update(cards = drawingPlayer.library.cards.drop(count)),
            hand = drawingPlayer.hand.update(cards = drawingPlayer.hand.cards + drawnCards)
        )
        val updatedPlayers = gameState.player.replaceAt(playerIndex, updatedPlayer)

        return update(gameState = gameState.update(players = updatedPlayers)).advanceTurnState()
    }

    private fun Game.untap(playerIndex: Int, permanentIndexes: List<Int>): Game {
        require(playerIndex == gameState.activePlayer) {
            "Only the active player can untap during the untap step."
        }
        require(gameState.phase == GamePhase.BEGINNING && gameState.step == GameStep.UNTAP_STEP) {
            "Untap actions are only supported during the untap step."
        }

        val untappingPlayer = gameState.player.getOrNull(playerIndex)
            ?: error("Unknown player index: $playerIndex.")
        val tappedPermanentIndexes = untappingPlayer.battlefield.permanents
            .mapIndexedNotNull { index, permanent -> if (permanent.tapped) index else null }
        require(permanentIndexes == tappedPermanentIndexes) {
            "Untap must specify all tapped permanents in battlefield order: $tappedPermanentIndexes."
        }

        val afterUntap = if (permanentIndexes.isEmpty()) {
            this
        } else {
            val updatedPermanents = untappingPlayer.battlefield.permanents.mapIndexed { index, permanent ->
                if (index in permanentIndexes) permanent.update(tapped = false) else permanent
            }
            val updatedPlayer = untappingPlayer.update(
                battlefield = untappingPlayer.battlefield.update(permanents = updatedPermanents)
            )
            update(
                gameState = gameState.update(players = gameState.player.replaceAt(playerIndex, updatedPlayer))
            )
        }
        return afterUntap.advanceTurnState()
    }

    private fun Game.passPriority(playerIndex: Int): Game {
        require(gameState.currentTurnState() in priorityTurnStates) {
            "Pass priority actions are not supported during ${gameState.phase.name}${gameState.step?.let { ", ${it.name}" } ?: ""}."
        }
        val expectedPlayer = requireNotNull(gameState.playerWithPriority) {
            "Player with priority is required while priority actions are valid."
        }
        require(playerIndex == expectedPlayer) {
            "Player $expectedPlayer must pass priority next."
        }

        val isLastPriorityPass = expectedPlayer == gameState.playerBeforeActive()
        return if (isLastPriorityPass) {
            advanceTurnState()
        } else {
            update(gameState = gameState.update(playerWithPriority = gameState.nextPlayerAfter(expectedPlayer)))
        }
    }

    private fun Game.play(playerIndex: Int, handCardIndex: Int): Game {
        require(playerIndex == gameState.activePlayer) {
            "Only the active player can play a card."
        }
        require(gameState.phase == GamePhase.MAIN_PHASE_1 || gameState.phase == GamePhase.MAIN_PHASE_2) {
            "Play actions are only supported during a main phase."
        }
        require(gameState.playerWithPriority == playerIndex) {
            "The active player must have priority to play a card."
        }

        val playingPlayer = gameState.player.getOrNull(playerIndex)
            ?: error("Unknown player index: $playerIndex.")
        require(handCardIndex in playingPlayer.hand.cards.indices) {
            "Hand card index must be in range 0..${playingPlayer.hand.cards.lastIndex}."
        }
        require(playingPlayer.landsPlayedThisTurn == 0) {
            "A player can play no more than one land each turn."
        }

        val playedCard = playingPlayer.hand.cards[handCardIndex]
        require(Land in playedCard.definition.types) {
            "Only land cards can be played."
        }

        val updatedPlayer = playingPlayer.update(
            hand = playingPlayer.hand.update(
                cards = playingPlayer.hand.cards.filterIndexed { index, _ -> index != handCardIndex }
            ),
            battlefield = playingPlayer.battlefield.update(
                permanents = playingPlayer.battlefield.permanents + Permanent(playedCard, tapped = false)
            ),
            landsPlayedThisTurn = playingPlayer.landsPlayedThisTurn + 1
        )
        return update(gameState = gameState.update(players = gameState.player.replaceAt(playerIndex, updatedPlayer)))
    }

    private fun Game.cast(playerIndex: Int, handCardIndex: Int): Game {
        require(playerIndex == gameState.activePlayer) {
            "Only the active player can cast a spell."
        }
        require(gameState.phase == GamePhase.MAIN_PHASE_1 || gameState.phase == GamePhase.MAIN_PHASE_2) {
            "Cast actions are only supported during a main phase."
        }
        require(gameState.playerWithPriority == playerIndex) {
            "The active player must have priority to cast a spell."
        }

        val castingPlayer = gameState.player.getOrNull(playerIndex)
            ?: error("Unknown player index: $playerIndex.")
        require(handCardIndex in castingPlayer.hand.cards.indices) {
            "Hand card index must be in range 0..${castingPlayer.hand.cards.lastIndex}."
        }

        val castCard = castingPlayer.hand.cards[handCardIndex]
        require(castCard.types.any { it != Land }) {
            "Only spell cards can be cast."
        }
        val manaCost = castCard.manaCost
        require(manaCost != null) {
            "A card without a mana cost cannot be cast."
        }
        require(castingPlayer.untappedLands().toManaPool().canPay(manaCost)) {
            "Spell mana cost cannot be paid."
        }

        val updatedPlayer = castingPlayer.update(
            hand = castingPlayer.hand.update(
                cards = castingPlayer.hand.cards.filterIndexed { index, _ -> index != handCardIndex }
            ),
            stack = castingPlayer.stack.update(cards = listOf(castCard))
        )
        return update(gameState = gameState.update(players = gameState.player.replaceAt(playerIndex, updatedPlayer)))
    }

    private fun Game.tap(playerIndex: Int, permanentIndexes: List<Int>): Game {
        val payingPlayerIndex = gameState.player.indexOfFirst { it.stack.cards.isNotEmpty() }
        require(payingPlayerIndex >= 0) {
            "Tap actions are only supported while casting a spell."
        }
        require(playerIndex == payingPlayerIndex) {
            "Player $payingPlayerIndex must pay for the spell being cast."
        }

        val payingPlayer = gameState.player[payingPlayerIndex]
        require(payingPlayer.stack.cards.size == 1) {
            "Tap payment requires exactly one spell on the stack."
        }
        val spellOnStack = payingPlayer.stack.cards.single()
        val manaCost = requireNotNull(spellOnStack.manaCost) {
            "Spell mana cost cannot be paid."
        }
        val requiredLandCount = requireNotNull(manaCost.requiredLandCount()) {
            "Spell mana cost cannot be paid."
        }
        require(permanentIndexes.size == requiredLandCount) {
            "Tap must specify exactly $requiredLandCount land(s) to pay the mana cost."
        }
        require(permanentIndexes.toSet().size == permanentIndexes.size) {
            "Tap cannot specify the same permanent more than once."
        }
        require(permanentIndexes.all { it in payingPlayer.battlefield.permanents.indices }) {
            "Tap permanent indexes must be in range 0..${payingPlayer.battlefield.permanents.lastIndex}."
        }

        val tappedPermanents = permanentIndexes.map { payingPlayer.battlefield.permanents[it] }
        require(tappedPermanents.all { Land in it.types }) {
            "Tap can only use land permanents to pay a mana cost."
        }
        require(tappedPermanents.all { !it.tapped }) {
            "Tap can only use untapped permanents to pay a mana cost."
        }
        require(tappedPermanents.toManaPool().canPay(manaCost)) {
            "Tapped lands do not pay the spell mana cost."
        }

        val tappedIndexSet = permanentIndexes.toSet()
        val updatedPermanents = payingPlayer.battlefield.permanents.mapIndexed { index, permanent ->
            if (index in tappedIndexSet) permanent.update(tapped = true) else permanent
        }
        val updatedPlayer = payingPlayer.update(
            battlefield = payingPlayer.battlefield.update(permanents = updatedPermanents + Permanent(spellOnStack, tapped = false)),
            stack = payingPlayer.stack.update(cards = emptyList())
        )
        return update(gameState = gameState.update(players = gameState.player.replaceAt(payingPlayerIndex, updatedPlayer)))
    }

    private fun Game.discardCards(playerIndex: Int, cardIndexes: List<Int>): Game {
        require(playerIndex == gameState.activePlayer) {
            "Only the active player can discard during cleanup."
        }
        require(gameState.phase == GamePhase.ENDING && gameState.step == GameStep.CLEANUP) {
            "Discard actions are only supported during cleanup."
        }

        val discardingPlayer = gameState.player.getOrNull(playerIndex)
            ?: error("Unknown player index: $playerIndex.")
        val discardCount = discardingPlayer.hand.cards.size - 7
        require(discardCount > 0) {
            "Discard is only valid when the active player has more than 7 cards in hand."
        }
        require(cardIndexes.size == discardCount) {
            "Cleanup discard must specify exactly $discardCount card(s)."
        }
        require(cardIndexes.toSet().size == cardIndexes.size) {
            "Cleanup discard cannot specify the same card more than once."
        }
        require(cardIndexes.all { it in discardingPlayer.hand.cards.indices }) {
            "Cleanup discard indexes must be in range 0..${discardingPlayer.hand.cards.lastIndex}."
        }

        val discardIndexSet = cardIndexes.toSet()
        val discardedCards = cardIndexes.map { discardingPlayer.hand.cards[it] }
        val updatedPlayer = discardingPlayer.update(
            hand = discardingPlayer.hand.update(
                cards = discardingPlayer.hand.cards.filterIndexed { index, _ -> index !in discardIndexSet }
            ),
            graveyard = discardingPlayer.graveyard.update(cards = discardingPlayer.graveyard.cards + discardedCards)
        )
        return update(
            gameState = gameState.update(players = gameState.player.replaceAt(playerIndex, updatedPlayer))
        ).advanceTurnState()
    }

    private fun Game.advanceTurnState(): Game {
        val nextTurnState = gameState.currentTurnState().next()
        val nextGameState = if (nextTurnState == null) {
            gameState.startNextTurn()
        } else {
            gameState.update(
                phase = nextTurnState.phase,
                step = nextTurnState.step,
                playerWithPriority = playerWithPriorityFor(nextTurnState, gameState.activePlayer)
            )
        }
        return update(gameState = nextGameState.skipUnneededCleanup())
    }

    private fun GameState.skipUnneededCleanup(): GameState =
        if (phase == GamePhase.ENDING && step == GameStep.CLEANUP && player[activePlayer].hand.cards.size <= 7) {
            startNextTurn()
        } else {
            this
        }

    private fun GameState.startNextTurn(): GameState =
        update(
            players = player.map { it.update(landsPlayedThisTurn = 0) },
            activePlayer = (activePlayer + 1) % player.size,
            phase = GamePhase.BEGINNING,
            step = GameStep.UNTAP_STEP,
            playerWithPriority = null
        )

    private fun GameState.nextPlayerAfter(playerIndex: Int): Int =
        (playerIndex + 1) % player.size

    private fun GameState.playerBeforeActive(): Int =
        (activePlayer + player.size - 1) % player.size

    private fun GameState.isGameOver(): Boolean =
        player.all { it.winLossState != null }

    private fun GameState.hasSpellBeingCast(): Boolean =
        player.any { it.stack.cards.isNotEmpty() }

    private fun PlayerState.untappedLands(): List<Permanent> =
        battlefield.permanents.filter { permanent -> Land in permanent.types && !permanent.tapped }

    private fun List<Permanent>.toManaPool(): ManaPool =
        fold(ManaPool()) { pool, permanent -> pool.add(permanent) }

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
            ManaSymbol.W, ManaSymbol.U, ManaSymbol.B, ManaSymbol.R, ManaSymbol.G, ManaSymbol.C -> 0
            else -> null
        }

    private fun List<ManaSymbol>.requiredLandCount(): Int? {
        var total = 0
        for (symbol in this) {
            total += when (symbol) {
                ManaSymbol.W, ManaSymbol.U, ManaSymbol.B, ManaSymbol.R, ManaSymbol.G, ManaSymbol.C -> 1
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
        fun add(permanent: Permanent): ManaPool {
            val basicLandType = permanent.subTypes.filterIsInstance<BasicLandType>().firstOrNull()
            return when (basicLandType) {
                Plains -> copy(white = white + 1)
                Island -> copy(blue = blue + 1)
                Swamp -> copy(black = black + 1)
                Mountain -> copy(red = red + 1)
                Forest -> copy(green = green + 1)
                else -> copy(colorless = colorless + 1)
            }
        }

        fun canPay(manaCost: List<ManaSymbol>): Boolean {
            var remaining = this
            var genericCost = 0
            for (symbol in manaCost) {
                remaining = when (symbol) {
                    ManaSymbol.W, ManaSymbol.U, ManaSymbol.B, ManaSymbol.R, ManaSymbol.G, ManaSymbol.C ->
                        remaining.payColoredOrColorless(symbol) ?: return false
                    else -> {
                        genericCost += symbol.genericCost() ?: return false
                        remaining
                    }
                }
            }
            return remaining.total >= genericCost
        }

        private fun payColoredOrColorless(symbol: ManaSymbol): ManaPool? =
            when (symbol) {
                ManaSymbol.W -> if (white > 0) copy(white = white - 1) else null
                ManaSymbol.U -> if (blue > 0) copy(blue = blue - 1) else null
                ManaSymbol.B -> if (black > 0) copy(black = black - 1) else null
                ManaSymbol.R -> if (red > 0) copy(red = red - 1) else null
                ManaSymbol.G -> if (green > 0) copy(green = green - 1) else null
                ManaSymbol.C -> if (colorless > 0) copy(colorless = colorless - 1) else null
                else -> this
            }

        private val total: Int
            get() = white + blue + black + red + green + colorless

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
                else -> null
            }
    }

    private fun GameState.withPlayerLost(playerIndex: Int): GameState {
        val losingPlayer = player.getOrNull(playerIndex)
            ?: error("Unknown player index: $playerIndex.")
        val playersWithLoser = player.replaceAt(
            playerIndex,
            losingPlayer.update(winLossState = WinLossState.PLAYER_LOST)
        )
        val remainingPlayerIndexes = playersWithLoser
            .mapIndexedNotNull { index, playerState ->
                if (playerState.winLossState != WinLossState.PLAYER_LOST) index else null
            }
        val updatedPlayers = if (remainingPlayerIndexes.size == 1) {
            val winnerIndex = remainingPlayerIndexes.single()
            playersWithLoser.replaceAt(
                winnerIndex,
                playersWithLoser[winnerIndex].update(winLossState = WinLossState.PLAYER_WON)
            )
        } else {
            playersWithLoser
        }
        return update(players = updatedPlayers)
    }

    private fun <T> List<T>.replaceAt(index: Int, value: T): List<T> =
        mapIndexed { currentIndex, currentValue -> if (currentIndex == index) value else currentValue }

    private fun GameState.currentTurnState(): TurnState =
        TurnState(phase, step)

    private fun TurnState.next(): TurnState? {
        val currentIndex = turnStates.indexOf(this)
        require(currentIndex >= 0) {
            "Unknown turn state: ${phase.name}${step?.let { ", ${it.name}" } ?: ""}."
        }
        return turnStates.getOrNull(currentIndex + 1)
    }

    private fun playerWithPriorityFor(turnState: TurnState, activePlayer: Int): Int? =
        if (turnState in priorityTurnStates) activePlayer else null

    private data class TurnState(
        val phase: GamePhase,
        val step: GameStep?
    )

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
