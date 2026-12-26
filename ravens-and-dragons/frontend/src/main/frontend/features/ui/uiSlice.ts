import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface UiState {
    selectedSquare: string | null;
    provisionalTurn: ProvisionalTurn | null;
}

export interface ProvisionalTurn {
    origin: string;
    destination: string;
    capturedSquares: string[];
}

export const initialUiState: UiState = {
    selectedSquare: null,
    provisionalTurn: null
};

const uiSlice = createSlice({
    name: "ui",
    initialState: initialUiState,
    reducers: {
        selectedSquareSet(state, action: PayloadAction<string | null>) {
            state.selectedSquare = action.payload;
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
            state.selectedSquare = null;
        }
    }
});

export const uiReducer = uiSlice.reducer;
export const uiActions = uiSlice.actions;
