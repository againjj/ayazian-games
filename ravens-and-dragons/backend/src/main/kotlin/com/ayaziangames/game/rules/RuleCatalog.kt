package com.ayaziangames.game.rules

import com.ayaziangames.game.bot.*
import com.ayaziangames.game.model.*


internal object RuleCatalog {
    private const val defaultSpecialSquare = "d4"
    private val sherwoodPresetBoard = linkedMapOf(
        "d4" to Piece.gold,
        "d5" to Piece.dragon,
        "c4" to Piece.dragon,
        "e4" to Piece.dragon,
        "d3" to Piece.dragon,
        "d7" to Piece.raven,
        "d6" to Piece.raven,
        "a4" to Piece.raven,
        "b4" to Piece.raven,
        "f4" to Piece.raven,
        "g4" to Piece.raven,
        "d2" to Piece.raven,
        "d1" to Piece.raven
    )
    private val sherwoodX9PresetBoard = shiftPresetBoard(sherwoodPresetBoard, fileOffset = 1, rankOffset = 1)

    private val freePlay = RuleConfiguration(
        summary = RuleConfigurationSummary(
            id = GameRules.freePlayRuleConfigurationId,
            name = "Free Play",
            descriptionSections = listOf(
                RuleDescriptionSection(
                    heading = "Overview",
                    paragraphs = listOf(
                        "Ravens are trying to steal the dragons' gold! Build the opening position on the create page, then ravens and dragons alternate turns once the game starts."
                    )
                ),
                RuleDescriptionSection(
                    heading = "Create Game",
                    paragraphs = listOf(
                        "On the create page, click any square to cycle through raven, dragon, gold, then empty. Starting the game locks in that drafted board as the live opening position."
                    )
                ),
                RuleDescriptionSection(
                    heading = "Turns",
                    paragraphs = listOf(
                        "The selected starting side moves first. Dragons may move the gold on their turns. To move, click on a piece, and then click on the destination square. After moving, you may optionally capture any number of opposing pieces. End the game to finish this game, then create a new game in the lobby to play again."
                    )
                )
            ),
            hasManualCapture = true,
            hasManualEndGame = true
        ),
        boardSize = GameRules.defaultBoardSize,
        specialSquare = defaultSpecialSquare,
        presetBoard = emptyMap(),
        startingSide = Side.dragons,
        ruleSet = FreePlayRuleEngine
    )

    private val sherwoodRules = RuleConfiguration(
        summary = createSherwoodSummary(
            id = "sherwood-rules",
            name = "Sherwood Rules",
            moveParagraphs = listOf(
                "Ravens move first.",
                "Ravens and dragons move any distance orthogonally without jumping. The gold is moved by the dragons and may move only one square orthogonally at a time.",
                "No piece may land on the center square after the gold leaves it, and only the gold may land on the corner squares.",
                "Normally, you may not expose one of your pieces to capture with a move. With Explicit captures, you may expose any of your pieces. The opponent may mark one or more exposed pieces for capture or respond with a move.",
            ),
            setupParagraph = "The game starts in a cross formation: gold in the center with dragons surrounding it, and two ravens behind each dragon."
        ),
        boardSize = GameRules.defaultBoardSize,
        specialSquare = defaultSpecialSquare,
        presetBoard = sherwoodPresetBoard,
        startingSide = Side.ravens,
        ruleSet = SherwoodRuleEngine
    )

    private val sherwoodX9Rules = RuleConfiguration(
        summary = createSherwoodSummary(
            id = "sherwood-x-9",
            name = "Sherwood x 9",
            moveParagraphs = listOf(
                "Ravens move first.",
                "Ravens and dragons move any distance orthogonally without jumping. The gold is moved by the dragons and may move only one square orthogonally at a time.",
                "No piece may land on the center square after the gold leaves it, and only the gold may land on the corner squares.",
                "Normally, you may not expose one of your pieces to capture with a move. With Explicit captures, you may expose any of your pieces. The opponent may mark one or more exposed pieces for capture or respond with a move.",
            ),
            setupParagraph = "The game starts in a cross formation: gold in the center with dragons surrounding it, and two ravens behind each dragon."
        ),
        boardSize = 9,
        specialSquare = "e5",
        presetBoard = sherwoodX9PresetBoard,
        startingSide = Side.ravens,
        ruleSet = SherwoodRuleEngine
    )

    private val ruleConfigurations = listOf(
        freePlay,
        sherwoodRules,
        sherwoodX9Rules
    )
    private val ruleConfigurationsById = ruleConfigurations.associateBy { it.summary.id }

    fun availableRuleConfigurations(): List<RuleConfigurationSummary> =
        ruleConfigurations.map { it.summary }

    fun getRuleConfiguration(ruleConfigurationId: String): RuleConfiguration =
        ruleConfigurationsById[ruleConfigurationId]
            ?: throw InvalidCommandException("Unknown rule configuration: $ruleConfigurationId")

    private fun createSherwoodSummary(
        id: String,
        name: String,
        moveParagraphs: List<String>,
        setupParagraph: String
    ): RuleConfigurationSummary = RuleConfigurationSummary(
        id = id,
        name = name,
        descriptionSections = listOf(
            RuleDescriptionSection(
                heading = "Overview",
                paragraphs = listOf(
                    "Ravens are trying to steal the dragons' gold! The dragons need to hide it in a corner to protect it."
                )
            ),
            RuleDescriptionSection(
                heading = "Setup",
                paragraphs = listOf(
                    setupParagraph,
                )
            ),
            RuleDescriptionSection(
                heading = "Moves",
                paragraphs = moveParagraphs
            ),
            RuleDescriptionSection(
                heading = "Captures",
                paragraphs = listOf(
                    "Ravens and dragons are captured by being sandwiched orthogonally by enemies, by an enemy plus the empty center, or by an enemy plus a corner. The gold is captured by four ravens in the center, by three ravens when beside the center, and otherwise like another piece.",
                    "With Explicit captures, mark each legal piece you want to capture and press End Turn. Unmarked pieces remain on the board. If any of your pieces are exposed, the opponent may mark one or more of them for capture or make a move, then press End Turn. A move with nothing marked for capture completes immediately. A response move is undone only if the original player marked something for capture."
                )
            ),
            RuleDescriptionSection(
                heading = "Winner",
                paragraphs = listOf(
                    "Dragons win if the gold reaches any corner square. Ravens win if they capture the gold. The game is drawn on repetition of the same position on the same player's turn, or when the side to move has no legal moves."
                )
            )
        ),
        hasManualCapture = false,
        hasManualEndGame = false
    )

    private fun shiftPresetBoard(
        presetBoard: Map<String, Piece>,
        fileOffset: Int,
        rankOffset: Int
    ): Map<String, Piece> {
        val shiftedBoard = LinkedHashMap<String, Piece>()

        presetBoard.forEach { (square, piece) ->
            val shiftedFile = square[0] + fileOffset
            val shiftedRank = square.drop(1).toInt() + rankOffset
            shiftedBoard["$shiftedFile$shiftedRank"] = piece
        }

        return shiftedBoard
    }
}
