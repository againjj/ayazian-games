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
        legalMoveSequence(snapshot, allowMovedPieceCapture = true)
            .sortedWith(compareBy(LegalMove::origin, LegalMove::destination))
            .toList()

    fun getExplicitCapturableSquares(snapshot: GameSnapshot, origin: String, destination: String): List<String> {
        val piece = snapshot.board[origin] ?: return emptyList()
        val moved = RuleEngineSupport.createMovedSnapshot(snapshot, origin, destination, piece)
        return getAutomaticallyCapturedSquares(moved, snapshot.activeSide)
    }

    override fun validateMove(snapshot: GameSnapshot, origin: String, destination: String, piece: Piece) {
        validateMove(snapshot, origin, destination, piece, allowMovedPieceCapture = false)
    }

    private fun validateMove(
        snapshot: GameSnapshot,
        origin: String,
        destination: String,
        piece: Piece,
        allowMovedPieceCapture: Boolean,
        ignoredPendingCaptures: Set<String> = emptySet()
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
        require(allowMovedPieceCapture || !isIllegalEnemySandwich(snapshot, destination, piece)) {
            "It is illegal to move a piece between two enemy pieces."
        }
        require(!wouldExposeFriendlyPieceToCapture(
            snapshot, origin, destination, piece, allowMovedPieceCapture, ignoredPendingCaptures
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
        validateMove(snapshot, origin, destination, piece, allowMovedPieceCapture = true)
        val moved = RuleEngineSupport.createMovedSnapshot(snapshot, origin, destination, piece)
        val legalCaptures = getAutomaticallyCapturedSquares(moved, snapshot.activeSide).toSet()
        require(capturedSquares.size == capturedSquares.toSet().size && capturedSquares.all(legalCaptures::contains)) {
            "Every marked capture must be distinct and legal."
        }
        val board = LinkedHashMap(moved.board)
        capturedSquares.forEach(board::remove)
        val afterCaptures = moved.copy(board = board)
        require(!otherFriendlyPieceWouldBeCaptured(
            afterCaptures, destination, snapshot.activeSide, alreadyCapturedFriendlySquares(snapshot)
        )) {
            "You may not move so that another friendly piece is captured."
        }
        val pendingMove = moved.pendingMove!!.copy(capturedSquares = capturedSquares)
        return if (capturedSquares.isNotEmpty() &&
            isCaptured(moved, destination, RuleEngineSupport.oppositeSide(snapshot.activeSide))) {
            moved.copy(
                phase = Phase.response,
                activeSide = RuleEngineSupport.oppositeSide(snapshot.activeSide),
                pendingMove = pendingMove
            )
        } else {
            finishExplicitTurn(afterCaptures.copy(pendingMove = pendingMove), switchSide = true)
        }
    }

    fun capturePendingMover(snapshot: GameSnapshot, square: String): GameSnapshot {
        val pending = requirePendingResponse(snapshot)
        require(square == pending.to) { "Only the moved piece may be captured in the response." }
        val board = LinkedHashMap(snapshot.board)
        board.remove(square)
        return finishExplicitTurn(
            snapshot.copy(
                board = board,
                pendingMove = pending.copy(capturedSquares = emptyList(), captureResponse = CaptureResponse.captured)
            ),
            switchSide = false
        )
    }

    fun captureExposedLastMover(snapshot: GameSnapshot, square: String): GameSnapshot {
        require(exposedLastMoverSquare(snapshot) == square) {
            "The last moved piece cannot be captured."
        }
        val last = snapshot.turns.last()
        val board = LinkedHashMap(snapshot.board)
        board.remove(square)
        val captured = snapshot.copy(
            board = board,
            turns = snapshot.turns.dropLast(1) + last.copy(captureResponse = CaptureResponse.captured),
            positionKeys = snapshot.positionKeys.dropLast(1)
        )
        val outcome = determineSherwoodOutcome(captured, square)
        return if (outcome != null) GameRules.endGame(captured, outcome) else finishExplicitCommittedTurn(captured)
    }

    fun exposedLastMoverSquare(snapshot: GameSnapshot): String? {
        if (snapshot.phase != Phase.move || snapshot.pendingMove != null) return null
        val last = snapshot.turns.lastOrNull() ?: return null
        val square = last.to ?: return null
        val piece = snapshot.board[square] ?: return null
        return square.takeIf {
            last.type == TurnType.move && last.capturedSquares.isEmpty() && last.captureResponse == null &&
                !GameRules.sideOwnsPiece(snapshot.activeSide, piece) && isCaptured(snapshot, square, snapshot.activeSide)
        }
    }

    fun declinePendingCapture(
        snapshot: GameSnapshot,
        origin: String,
        destination: String,
        capturedSquares: List<String> = emptyList()
    ): GameSnapshot {
        val pending = requirePendingResponse(snapshot)
        require(!capturedSquares.contains(pending.to)) {
            "The moved piece cannot be captured while making a response move."
        }
        require(origin != destination) { "Origin and destination must be different." }
        val piece = snapshot.board[origin] ?: throw IllegalArgumentException("No piece exists at $origin.")
        require(!snapshot.board.containsKey(destination)) { "Destination $destination is occupied." }
        require(GameRules.sideOwnsPiece(snapshot.activeSide, piece)) {
            "The responding side cannot move the piece at $origin."
        }
        validateMove(snapshot, origin, destination, piece, allowMovedPieceCapture = true,
            ignoredPendingCaptures = pending.capturedSquares.toSet())
        if (pending.capturedSquares.isEmpty()) {
            val completed = completePendingMoveWithoutCaptures(snapshot)
            require(completed.phase == Phase.move) { "The game ended before the response move." }
            return applyExplicitMove(completed, origin, destination, piece, capturedSquares)
        }
        val board = LinkedHashMap(snapshot.board)
        pending.capturedSquares.forEach(board::remove)
        return finishExplicitTurn(
            snapshot.copy(board = board, pendingMove = pending.copy(captureResponse = CaptureResponse.declined)),
            switchSide = false
        )
    }

    fun completePendingMoveWithoutCaptures(snapshot: GameSnapshot): GameSnapshot {
        val pending = requirePendingResponse(snapshot)
        require(pending.capturedSquares.isEmpty()) { "The pending move still requires a response." }
        return finishExplicitTurn(snapshot, switchSide = false)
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
        return if (legalMoveSequence(withHistory, allowMovedPieceCapture = true).none() &&
            exposedLastMoverSquare(withHistory) == null) {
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

    private fun legalMoveSequence(snapshot: GameSnapshot, allowMovedPieceCapture: Boolean = false): Sequence<LegalMove> =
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
                        validateMove(snapshot, origin, destination, piece, allowMovedPieceCapture)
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
        piece: Piece,
        allowMovedPieceCapture: Boolean,
        ignoredPendingCaptures: Set<String>
    ): Boolean {
        val movedSnapshot = RuleEngineSupport.createMovedSnapshot(snapshot, origin, destination, piece)
        val opposingSide = RuleEngineSupport.oppositeSide(snapshot.activeSide)
        if (!allowMovedPieceCapture && piece == Piece.gold) {
            if (isGoldCaptured(movedSnapshot, destination)) {
                return true
            }
        } else if (!allowMovedPieceCapture && isRegularPieceCaptured(movedSnapshot, destination, opposingSide)) {
            return true
        }
        val capturedByMover = getAutomaticallyCapturedSquares(movedSnapshot, snapshot.activeSide)
        val boardAfterMoverCaptures = LinkedHashMap(movedSnapshot.board)
        capturedByMover.forEach(boardAfterMoverCaptures::remove)
        val alreadyCaptured = alreadyCapturedFriendlySquares(snapshot)
        return boardAfterMoverCaptures.entries
            .filter { (_, remainingPiece) -> GameRules.sideOwnsPiece(snapshot.activeSide, remainingPiece) }
            .filter { (square, _) -> square != destination && square !in ignoredPendingCaptures && square !in alreadyCaptured }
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

    private fun otherFriendlyPieceWouldBeCaptured(
        snapshot: GameSnapshot,
        movedSquare: String,
        movingSide: Side,
        alreadyCaptured: Set<String>
    ): Boolean =
        snapshot.board.entries.any { (square, piece) ->
            square != movedSquare && square !in alreadyCaptured && GameRules.sideOwnsPiece(movingSide, piece) &&
                isCaptured(snapshot, square, RuleEngineSupport.oppositeSide(movingSide))
        }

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
