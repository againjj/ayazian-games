import type { ComponentType } from "react";

export interface GameEntryIdentity {
    slug: string;
    displayName: string;
}

interface GameEntryComponents {
    CreateScreen: ComponentType<{ gameName: string; onStartGame: (options?: GameStartOptions | boolean) => void }>;
    PlayScreen: ComponentType;
}

export interface GameStartOptions {
    publiclyListed?: boolean;
    [key: string]: unknown;
}

interface GameEntryLifecycle<AppDispatch = unknown> {
    useSession: () => void;
    startGame: (dispatch: AppDispatch, gameSlug: string, options?: GameStartOptions) => Promise<string | null>;
    openGame: (dispatch: AppDispatch, gameId: string) => void | Promise<boolean>;
    returnToLobby: (dispatch: AppDispatch) => void;
    enterCreateMode: (dispatch: AppDispatch) => void;
    clearCreateMode: (dispatch: AppDispatch) => void;
}

export interface GameEntry<AppDispatch = unknown> {
    identity: GameEntryIdentity;
    components: GameEntryComponents;
    lifecycle: GameEntryLifecycle<AppDispatch>;
}

export const buildGamePlayPath = (gameId: string): string => `/g/${encodeURIComponent(gameId.trim())}`;
