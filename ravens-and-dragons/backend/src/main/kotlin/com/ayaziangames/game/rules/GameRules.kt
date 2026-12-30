package com.ayaziangames.game.rules

import com.ayaziangames.game.bot.*
import com.ayaziangames.game.model.*


object GameRules {
    const val freePlayRuleConfigurationId = "free-play"
    const val defaultBoardSize = 7
    val supportedFreePlayBoardSizes = BoardCoordinates.supportedBoardSizes

    fun availableRuleConfigurations(): List<RuleConfigurationSummary> =
        RuleCatalog.availableRuleConfigurations()

    fun createInitialSnapshot(
        ruleConfigurationId: String = freePlayRuleConfigurationId,
        selectedStartingSide: Side = Side.dragons,
        selectedBoardSize: Int = defaultBoardSize,
        initialBoard: Map<String, Piece>? = null
    ): GameSnapshot =
        GameSnapshotFactory.createInitialSnapshot(ruleConfigurationId, selectedStartingSide, selectedBoardSize, initialBoard)

    fun createIdleSnapshot(
        ruleConfigurationId: String,
        selectedStartingSide: Side = Side.dragons,
        selectedBoardSize: Int = defaultBoardSize
    ): GameSnapshot =
        GameSnapshotFactory.createIdleSnapshot(ruleConfigurationId, selectedStartingSide, selectedBoardSize)

    fun startGame(
        ruleConfigurationId: String = freePlayRuleConfigurationId,
        selectedStartingSide: Side = Side.dragons,
        selectedBoardSize: Int = defaultBoardSize,
        initialBoard: Map<String, Piece>? = null
    ): GameSnapshot =
        GameSnapshotFactory.startGame(ruleConfigurationId, selectedStartingSide, selectedBoardSize, initialBoard)

    fun endGame(snapshot: GameSnapshot, outcome: String = "Game ended"): GameSnapshot = snapshot.copy(
        phase = Phase.none,
        activeSide = RuleCatalog.getRuleConfiguration(snapshot.ruleConfigurationId).startingSide,
        pendingMove = null,
        turns = snapshot.turns + TurnRecord(type = TurnType.gameOver, outcome = outcome)
    )

    fun commitTurn(snapshot: GameSnapshot): GameSnapshot =
        RuleCatalog.getRuleConfiguration(snapshot.ruleConfigurationId).ruleSet.commitPendingTurn(snapshot)

    fun getCapturableSquares(snapshot: GameSnapshot): List<String> =
        RuleCatalog.getRuleConfiguration(snapshot.ruleConfigurationId).ruleSet.getCapturableSquares(snapshot)

    fun movePiece(snapshot: GameSnapshot, origin: String, destination: String): GameSnapshot {
        require(origin != destination) { "Origin and destination must be different." }

        val piece = snapshot.board[origin] ?: throw IllegalArgumentException("No piece exists at $origin.")
        require(!snapshot.board.containsKey(destination)) { "Destination $destination is occupied." }
        require(sideOwnsPiece(snapshot.activeSide, piece)) { "The active side cannot move the piece at $origin." }

        val configuration = RuleCatalog.getRuleConfiguration(snapshot.ruleConfigurationId)
        configuration.ruleSet.validateMove(snapshot, origin, destination, piece)
        return configuration.ruleSet.applyMove(snapshot, origin, destination, piece)
    }

    fun movePieceWithExplicitCaptures(
        snapshot: GameSnapshot,
        origin: String,
        destination: String,
        capturedSquares: List<String>
    ): GameSnapshot {
        require(origin != destination) { "Origin and destination must be different." }
        val piece = snapshot.board[origin] ?: throw IllegalArgumentException("No piece exists at $origin.")
        require(!snapshot.board.containsKey(destination)) { "Destination $destination is occupied." }
        require(sideOwnsPiece(snapshot.activeSide, piece)) { "The active side cannot move the piece at $origin." }
        return SherwoodRuleEngine.applyExplicitMove(snapshot, origin, destination, piece, capturedSquares)
    }

    fun capturePendingMover(snapshot: GameSnapshot, square: String): GameSnapshot =
        SherwoodRuleEngine.capturePendingMover(snapshot, square)

    fun captureExposedLastMover(snapshot: GameSnapshot, square: String): GameSnapshot =
        SherwoodRuleEngine.captureExposedLastMover(snapshot, square)

    fun exposedLastMoverSquare(snapshot: GameSnapshot): String? =
        SherwoodRuleEngine.exposedLastMoverSquare(snapshot)

    fun declinePendingCapture(
        snapshot: GameSnapshot,
        origin: String,
        destination: String,
        capturedSquares: List<String> = emptyList()
    ): GameSnapshot = SherwoodRuleEngine.declinePendingCapture(snapshot, origin, destination, capturedSquares)

    fun completePendingMoveWithoutCaptures(snapshot: GameSnapshot): GameSnapshot =
        SherwoodRuleEngine.completePendingMoveWithoutCaptures(snapshot)

    fun getExplicitLegalMoves(snapshot: GameSnapshot): List<LegalMove> =
        if (snapshot.phase == Phase.move) SherwoodRuleEngine.getExplicitLegalMoves(snapshot) else emptyList()

    fun getExplicitCapturableSquares(snapshot: GameSnapshot, origin: String, destination: String): List<String> =
        SherwoodRuleEngine.getExplicitCapturableSquares(snapshot, origin, destination)

    fun getLegalMoves(snapshot: GameSnapshot): List<LegalMove> {
        if (snapshot.phase != Phase.move) {
            return emptyList()
        }

        val ruleSet = RuleCatalog.getRuleConfiguration(snapshot.ruleConfigurationId).ruleSet
        return ruleSet.getLegalMoves(snapshot)
    }

    fun countLegalMoves(snapshot: GameSnapshot): Int {
        if (snapshot.phase != Phase.move) {
            return 0
        }

        val ruleSet = RuleCatalog.getRuleConfiguration(snapshot.ruleConfigurationId).ruleSet
        return ruleSet.countLegalMoves(snapshot)
    }

    fun capturePiece(snapshot: GameSnapshot, square: String): GameSnapshot =
        RuleCatalog.getRuleConfiguration(snapshot.ruleConfigurationId).ruleSet.capturePiece(snapshot, square)

    fun isManualCapture(snapshot: GameSnapshot): Boolean =
        RuleCatalog.getRuleConfiguration(snapshot.ruleConfigurationId).summary.hasManualCapture

    fun hasManualEndGame(snapshot: GameSnapshot): Boolean =
        RuleCatalog.getRuleConfiguration(snapshot.ruleConfigurationId).summary.hasManualEndGame

    fun getRuleConfigurationSummary(ruleConfigurationId: String): RuleConfigurationSummary =
        RuleCatalog.getRuleConfiguration(ruleConfigurationId).summary

    fun validateBoardSize(boardSize: Int) {
        require(boardSize in supportedFreePlayBoardSizes) {
            "Board size must be one of: ${supportedFreePlayBoardSizes.joinToString()}."
        }
    }

    fun sideOwnsPiece(side: Side, piece: Piece): Boolean =
        when (piece) {
            Piece.gold -> side == Side.dragons
            Piece.dragon -> side == Side.dragons
            Piece.raven -> side == Side.ravens
        }
}
