import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface UiState {
    selectedSquare: string | null;
    provisionalTurn: ProvisionalTurn | null;
    responseCapturedSquares: string[];
    dismissedPendingResponseVersion: number | null;
    dismissedDeclineVersion: number | null;
    shownDeclineVersion: number | null;
}

export interface ProvisionalTurn {
    origin: string;
    destination: string;
    capturedSquares: string[];
}

export const initialUiState: UiState = {
    selectedSquare: null,
    provisionalTurn: null,
    responseCapturedSquares: [],
    dismissedPendingResponseVersion: null,
    dismissedDeclineVersion: null,
    shownDeclineVersion: null
};

const uiSlice = createSlice({
    name: "ui",
    initialState: initialUiState,
    reducers: {
        selectedSquareSet(state, action: PayloadAction<string | null>) {
            state.selectedSquare = action.payload;
        },
        responseCaptureToggled(state, action: PayloadAction<string>) {
            state.responseCapturedSquares = state.responseCapturedSquares.includes(action.payload)
                ? state.responseCapturedSquares.filter((square) => square !== action.payload)
                : [...state.responseCapturedSquares, action.payload];
            state.selectedSquare = state.responseCapturedSquares[0] ?? null;
        },
        provisionalMoveSet(state, action: PayloadAction<{ origin: string; destination: string } | null>) {
            state.provisionalTurn = action.payload
                ? { ...action.payload, capturedSquares: [] }
                : null;
        },
        provisionalCaptureToggled(state, action: PayloadAction<string>) {
            if (state.provisionalTurn) {
                state.provisionalTurn.capturedSquares = state.provisionalTurn.capturedSquares.includes(action.payload)
                    ? state.provisionalTurn.capturedSquares.filter((square) => square !== action.payload)
                    : [...state.provisionalTurn.capturedSquares, action.payload];
            }
        },
        provisionalTurnCleared(state) {
            state.provisionalTurn = null;
            state.responseCapturedSquares = [];
            state.selectedSquare = null;
        },
        pendingResponseDismissed(state, action: PayloadAction<number>) {
            state.dismissedPendingResponseVersion = action.payload;
        },
        declineDismissed(state, action: PayloadAction<number>) {
            state.dismissedDeclineVersion = action.payload;
        },
        declineShown(state, action: PayloadAction<number>) {
            state.shownDeclineVersion = action.payload;
        },
        responseDialogsReset(state) {
            state.dismissedPendingResponseVersion = null;
            state.dismissedDeclineVersion = null;
            state.shownDeclineVersion = null;
        }
    }
});

export const uiReducer = uiSlice.reducer;
export const uiActions = uiSlice.actions;
