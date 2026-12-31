package com.ayaziangames.game.rules

import com.ayaziangames.game.bot.*
import com.ayaziangames.game.model.*


internal object SherwoodRuleEngine : RuleSet {
    override fun getLegalMoves(snapshot: GameSnapshot): List<LegalMove> =
        legalMoveSequence(snapshot)
            .sortedWith(compareBy(LegalMove::origin, LegalMove::destination))
            .toList()

    override fun countLegalMoves(snapshot: GameSnapshot): Int =
        legalMoveSequence(snapshot).count()

    fun getExplicitLegalMoves(snapshot: GameSnapshot): List<LegalMove> =
        legalMoveSequence(snapshot, allowFriendlyExposure = true)
            .sortedWith(compareBy(LegalMove::origin, LegalMove::destination))
            .toList()

    fun getExplicitCapturableSquares(snapshot: GameSnapshot, origin: String, destination: String): List<String> {
        val piece = snapshot.board[origin] ?: return emptyList()
        val moved = RuleEngineSupport.createMovedSnapshot(snapshot, origin, destination, piece)
        return getAutomaticallyCapturedSquares(moved, snapshot.activeSide)
    }

    override fun validateMove(snapshot: GameSnapshot, origin: String, destination: String, piece: Piece) {
        validateMove(snapshot, origin, destination, piece, allowFriendlyExposure = false)
    }

    private fun validateMove(
        snapshot: GameSnapshot,
        origin: String,
        destination: String,
        piece: Piece,
        allowFriendlyExposure: Boolean
    ) {
        val path = BoardCoordinates.pathBetween(origin, destination, snapshot.boardSize)
        require(path.isNotEmpty() || origin[0] == destination[0] || origin.drop(1) == destination.drop(1)) {
            "Pieces must move vertically or horizontally."
        }
        if (piece == Piece.gold) {
            require(isSingleOrthogonalStep(origin, destination, snapshot.boardSize)) {
                "The gold may move only one square at a time."
            }
        }
        require(path.none { snapshot.board.containsKey(it) }) {
            "Pieces may not jump over other pieces."
        }
        require(!BoardCoordinates.isCenter(destination, snapshot.specialSquare)) {
            "No piece may land on the center square."
        }
        require(piece == Piece.gold || !BoardCoordinates.isCorner(destination, snapshot.boardSize)) {
            "Only the gold may land on a corner square."
        }
        require(allowFriendlyExposure || !isIllegalEnemySandwich(snapshot, destination, piece)) {
            "It is illegal to move a piece between two enemy pieces."
        }
        require(allowFriendlyExposure || !wouldExposeFriendlyPieceToCapture(
            snapshot, origin, destination, piece
        )) {
            "You may not move so that your piece is captured."
        }
    }

    fun applyExplicitMove(
        snapshot: GameSnapshot,
        origin: String,
        destination: String,
        piece: Piece,
        capturedSquares: List<String>
    ): GameSnapshot {
        validateMove(snapshot, origin, destination, piece, allowFriendlyExposure = true)
        val moved = RuleEngineSupport.createMovedSnapshot(snapshot, origin, destination, piece)
        val legalCaptures = getAutomaticallyCapturedSquares(moved, snapshot.activeSide).toSet()
        require(capturedSquares.size == capturedSquares.toSet().size && capturedSquares.all(legalCaptures::contains)) {
            "Every marked capture must be distinct and legal."
        }
        val board = LinkedHashMap(moved.board)
        capturedSquares.forEach(board::remove)
        val afterCaptures = moved.copy(board = board)
        val pendingMove = moved.pendingMove!!.copy(capturedSquares = capturedSquares)
        return if (capturedSquares.isNotEmpty() &&
            getAutomaticallyCapturedSquares(moved, RuleEngineSupport.oppositeSide(snapshot.activeSide)).isNotEmpty()) {
            moved.copy(
                phase = Phase.response,
                activeSide = RuleEngineSupport.oppositeSide(snapshot.activeSide),
                pendingMove = pendingMove
            )
        } else {
            finishExplicitTurn(afterCaptures.copy(pendingMove = pendingMove), switchSide = true)
        }
    }

    fun captureResponseSquares(snapshot: GameSnapshot): List<String> {
        val proposed = when (snapshot.phase) {
            Phase.response -> snapshot.pendingMove
            Phase.move -> snapshot.turns.lastOrNull()?.takeIf { it.capturedSquares.isEmpty() }
            else -> null
        } ?: return emptyList()
        val movedPiece = snapshot.board[proposed.to] ?: return emptyList()
        if (proposed.type != TurnType.move || proposed.captureResponse != null ||
            GameRules.sideOwnsPiece(snapshot.activeSide, movedPiece)) return emptyList()
        return getAutomaticallyCapturedSquares(snapshot, snapshot.activeSide)
    }

    fun applyCaptureResponse(snapshot: GameSnapshot, squares: List<String>): GameSnapshot {
        val legalCaptures = captureResponseSquares(snapshot).toSet()
        require(squares.isNotEmpty() && squares.distinct().size == squares.size && squares.all(legalCaptures::contains)) {
            "Every response capture must be distinct and legal."
        }
        val board = LinkedHashMap(snapshot.board)
        squares.forEach(board::remove)
        val proposed = if (snapshot.phase == Phase.response) requirePendingResponse(snapshot) else snapshot.turns.last()
        val resolved = proposed.copy(
            capturedSquares = emptyList(), captureResponse = CaptureResponse.captured, captureResponseSquares = squares
        )
        if (snapshot.phase == Phase.response) {
            return finishExplicitTurn(snapshot.copy(board = board, pendingMove = resolved), switchSide = false)
        }
        val captured = snapshot.copy(
            board = board,
            turns = snapshot.turns.dropLast(1) + resolved,
            positionKeys = snapshot.positionKeys.dropLast(1)
        )
        val outcome = determineSherwoodOutcome(captured, proposed.to!!)
        return if (outcome != null) GameRules.endGame(captured, outcome) else finishExplicitCommittedTurn(captured)
    }

    fun declinePendingCapture(
        snapshot: GameSnapshot,
        origin: String,
        destination: String,
        capturedSquares: List<String> = emptyList()
    ): GameSnapshot {
        val pending = requirePendingResponse(snapshot)
        require(capturedSquares.none(captureResponseSquares(snapshot)::contains)) {
            "Exposed pieces cannot be captured while making a response move."
        }
        require(origin != destination) { "Origin and destination must be different." }
        val piece = snapshot.board[origin] ?: throw IllegalArgumentException("No piece exists at $origin.")
        require(!snapshot.board.containsKey(destination)) { "Destination $destination is occupied." }
        require(GameRules.sideOwnsPiece(snapshot.activeSide, piece)) {
            "The responding side cannot move the piece at $origin."
        }
        validateMove(snapshot, origin, destination, piece, allowFriendlyExposure = true)
        val board = LinkedHashMap(snapshot.board)
        pending.capturedSquares.forEach(board::remove)
        return finishExplicitTurn(
            snapshot.copy(board = board, pendingMove = pending.copy(captureResponse = CaptureResponse.declined)),
            switchSide = false
        )
    }

    private fun requirePendingResponse(snapshot: GameSnapshot): TurnRecord {
        require(snapshot.phase == Phase.response && snapshot.pendingMove?.to != null) {
            "No capture response is pending."
        }
        return snapshot.pendingMove
    }

    private fun finishExplicitTurn(snapshot: GameSnapshot, switchSide: Boolean): GameSnapshot {
        val pending = snapshot.pendingMove ?: return snapshot
        val completed = snapshot.copy(
            phase = Phase.move,
            activeSide = if (switchSide) RuleEngineSupport.oppositeSide(snapshot.activeSide) else snapshot.activeSide,
            pendingMove = null,
            turns = snapshot.turns + pending
        )
        val outcome = determineSherwoodOutcome(completed, pending.to!!)
        return if (outcome != null) GameRules.endGame(completed, outcome) else finishExplicitCommittedTurn(completed)
    }

    private fun finishExplicitCommittedTurn(snapshot: GameSnapshot): GameSnapshot {
        val key = positionKey(snapshot)
        val repeated = snapshot.positionKeys.contains(key)
        val withHistory = snapshot.copy(positionKeys = snapshot.positionKeys + key)
        if (repeated) return GameRules.endGame(withHistory, "Draw by repetition")
        return if (legalMoveSequence(withHistory, allowFriendlyExposure = true).none() &&
            captureResponseSquares(withHistory).isEmpty()) {
            GameRules.endGame(withHistory, "Draw by no legal move")
        } else withHistory
    }

    override fun applyMove(snapshot: GameSnapshot, origin: String, destination: String, piece: Piece): GameSnapshot =
        RuleEngineSupport.applyAutomaticMove(
            snapshot,
            origin,
            destination,
            piece,
            capturedSquares = { movedSnapshot ->
                getAutomaticallyCapturedSquares(movedSnapshot, snapshot.activeSide)
            },
            resolveOutcome = ::determineSherwoodOutcome
        )

    override fun finishCommittedTurn(snapshot: GameSnapshot): GameSnapshot {
        val positionKey = positionKey(snapshot)
        val repeated = snapshot.positionKeys.contains(positionKey)
        val snapshotWithHistory = snapshot.copy(positionKeys = snapshot.positionKeys + positionKey)

        if (repeated) {
            return GameRules.endGame(snapshotWithHistory, "Draw by repetition")
        }

        return if (GameRules.getLegalMoves(snapshotWithHistory).isEmpty()) {
            GameRules.endGame(snapshotWithHistory, "Draw by no legal move")
        } else {
            snapshotWithHistory
        }
    }

    override fun positionKey(snapshot: GameSnapshot): String {
        val boardKey = snapshot.board.entries
            .sortedBy { it.key }
            .joinToString(",") { "${it.key}:${it.value.name}" }
        return "${snapshot.ruleConfigurationId}|${snapshot.activeSide.name}|$boardKey"
    }

    private fun isSingleOrthogonalStep(origin: String, destination: String, boardSize: Int): Boolean =
        BoardCoordinates.isOrthogonallyAdjacent(origin, destination, boardSize)

    private fun legalMoveSequence(snapshot: GameSnapshot, allowFriendlyExposure: Boolean = false): Sequence<LegalMove> =
        snapshot.board.entries
            .asSequence()
            .filter { (_, piece) -> GameRules.sideOwnsPiece(snapshot.activeSide, piece) }
            .flatMap { (origin, piece) ->
                val candidateDestinations = if (piece == Piece.gold) {
                    BoardCoordinates.neighbors(origin, snapshot.boardSize)
                        .asSequence()
                        .filter { destination -> !snapshot.board.containsKey(destination) }
                } else {
                    BoardCoordinates.orthogonalRays(origin, snapshot.boardSize)
                        .asSequence()
                        .flatMap { ray -> ray.asSequence().takeWhile { square -> !snapshot.board.containsKey(square) } }
                }

                candidateDestinations.mapNotNull { destination ->
                    try {
                        validateMove(snapshot, origin, destination, piece, allowFriendlyExposure)
                        LegalMove(origin, destination)
                    } catch (_: IllegalArgumentException) {
                        null
                    } catch (_: IllegalStateException) {
                        null
                    }
                }
            }

    private fun wouldExposeFriendlyPieceToCapture(
        snapshot: GameSnapshot,
        origin: String,
        destination: String,
        piece: Piece
    ): Boolean {
        val movedSnapshot = RuleEngineSupport.createMovedSnapshot(snapshot, origin, destination, piece)
        val opposingSide = RuleEngineSupport.oppositeSide(snapshot.activeSide)
        if (piece == Piece.gold) {
            if (isGoldCaptured(movedSnapshot, destination)) {
                return true
            }
        } else if (isRegularPieceCaptured(movedSnapshot, destination, opposingSide)) {
            return true
        }
        val capturedByMover = getAutomaticallyCapturedSquares(movedSnapshot, snapshot.activeSide)
        val boardAfterMoverCaptures = LinkedHashMap(movedSnapshot.board)
        capturedByMover.forEach(boardAfterMoverCaptures::remove)
        val alreadyCaptured = alreadyCapturedFriendlySquares(snapshot)
        return boardAfterMoverCaptures.entries
            .filter { (_, remainingPiece) -> GameRules.sideOwnsPiece(snapshot.activeSide, remainingPiece) }
            .filter { (square, _) -> square != destination && square !in alreadyCaptured }
            .any { (square, remainingPiece) ->
                if (remainingPiece == Piece.gold) {
                    isGoldCaptured(movedSnapshot.copy(board = boardAfterMoverCaptures), square)
                } else {
                    isRegularPieceCaptured(movedSnapshot.copy(board = boardAfterMoverCaptures), square, opposingSide)
                }
            }
    }

    private fun isCaptured(snapshot: GameSnapshot, square: String, capturingSide: Side): Boolean =
        if (snapshot.board[square] == Piece.gold) isGoldCaptured(snapshot, square)
        else isRegularPieceCaptured(snapshot, square, capturingSide)

    private fun alreadyCapturedFriendlySquares(snapshot: GameSnapshot): Set<String> =
        snapshot.board.entries
            .filter { (_, piece) -> GameRules.sideOwnsPiece(snapshot.activeSide, piece) }
            .filter { (square, _) -> isCaptured(snapshot, square, RuleEngineSupport.oppositeSide(snapshot.activeSide)) }
            .mapTo(mutableSetOf()) { it.key }

    private fun determineSherwoodOutcome(snapshot: GameSnapshot, destination: String): String? {
        if (snapshot.board[destination] == Piece.gold && BoardCoordinates.isCorner(destination, snapshot.boardSize)) {
            return "Dragons win"
        }

        if (snapshot.board.values.none { it == Piece.raven }) {
            return "Dragons win"
        }

        return if (snapshot.board.values.none { it == Piece.gold }) {
            "Ravens win"
        } else {
            null
        }
    }

    private fun isIllegalEnemySandwich(snapshot: GameSnapshot, destination: String, movedPiece: Piece): Boolean =
        BoardCoordinates.oppositePairs(destination, snapshot.boardSize).any { (first, second) ->
            isEnemy(snapshot.board[first], movedPiece) && isEnemy(snapshot.board[second], movedPiece)
        }

    private fun isEnemy(piece: Piece?, movedPiece: Piece): Boolean {
        if (piece == null) {
            return false
        }

        return when (movedPiece) {
            Piece.raven -> piece == Piece.dragon || piece == Piece.gold
            Piece.dragon, Piece.gold -> piece == Piece.raven
        }
    }

    private fun getAutomaticallyCapturedSquares(snapshot: GameSnapshot, capturingSide: Side): List<String> =
        snapshot.board.entries
            .filter { (_, piece) -> !GameRules.sideOwnsPiece(capturingSide, piece) }
            .filter { (square, piece) ->
                if (piece == Piece.gold) {
                    isGoldCaptured(snapshot, square)
                } else {
                    isRegularPieceCaptured(snapshot, square, capturingSide)
                }
            }
            .map { (square) -> square }
            .sorted()

    private fun isGoldCaptured(snapshot: GameSnapshot, square: String): Boolean {
        if (BoardCoordinates.isCenter(square, snapshot.specialSquare)) {
            return BoardCoordinates.neighbors(square, snapshot.boardSize).all { snapshot.board[it] == Piece.raven }
        }

        if (BoardCoordinates.isOrthogonallyAdjacent(square, snapshot.specialSquare, snapshot.boardSize)) {
            return BoardCoordinates.neighbors(square, snapshot.boardSize)
                .filter { it != snapshot.specialSquare }
                .all { snapshot.board[it] == Piece.raven }
        }

        return isRegularPieceCaptured(snapshot, square, Side.ravens)
    }

    private fun isRegularPieceCaptured(
        snapshot: GameSnapshot,
        square: String,
        capturingSide: Side
    ): Boolean = BoardCoordinates.oppositePairs(square, snapshot.boardSize).any { (first, second) ->
        isHostileSquare(snapshot, first, capturingSide) && isHostileSquare(snapshot, second, capturingSide)
    }

    private fun isHostileSquare(snapshot: GameSnapshot, square: String, capturingSide: Side): Boolean {
        val piece = snapshot.board[square]
        if (piece != null) {
            return GameRules.sideOwnsPiece(capturingSide, piece)
        }

        return BoardCoordinates.isCorner(square, snapshot.boardSize) ||
            BoardCoordinates.isCenter(square, snapshot.specialSquare)
    }
}
