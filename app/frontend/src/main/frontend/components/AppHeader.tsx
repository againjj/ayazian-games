import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { AuthUserSummary } from "@ayaziangames/platform-frontend/auth-types";
import { buildGamePlayPath, type GameEntryIdentity } from "@ayaziangames/platform-frontend/game-entry";

import ayazianGamesLogoUrl from "../assets/AyazianGamesLogo.png";
import type { AppPage } from "../hooks/useGameRoute.js";
import { comparePlayerGames } from "../features/playerGames/playerGameOrder.js";
import type { PlayerGameListing } from "../features/playerGames/playerGamesClient.js";
import { GameLinkCopyButton } from "./GameLinkCopyButton.js";

const appTitle = "Ayazian Games";

const HeaderLogo = memo(() => (
    <span className="header-logo-clip">
        <img className="header-logo" src={ayazianGamesLogoUrl} alt={appTitle} />
    </span>
));

const HeaderHome = memo(({ isLogin, onNavigateToLobby }: {
    isLogin: boolean;
    onNavigateToLobby: () => void;
}) => (
    <a
        className="header-home-link"
        href={isLogin ? undefined : "/lobby"}
        onClick={isLogin ? undefined : (event) => {
            event.preventDefault();
            onNavigateToLobby();
        }}
    >
        <HeaderLogo />
    </a>
));

const HeaderActions = memo(({ displayName, isFullscreenSupported, onFullscreen }: {
    displayName: string | null;
    isFullscreenSupported: boolean;
    onFullscreen: () => void;
}) => (
    <div className="hero-actions">
        {displayName !== null ? (
            <span className="user-display-name" title={displayName}>{displayName}</span>
        ) : null}
        {isFullscreenSupported ? (
            <button
                id="fullscreen-button"
                className="icon-button"
                type="button"
                title="Full screen"
                aria-label="Full screen"
                onClick={onFullscreen}
            >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                </svg>
            </button>
        ) : null}
    </div>
));

interface AppHeaderProps {
    page: AppPage;
    locationPath: string;
    currentUser: AuthUserSummary | null;
    currentGameId: string | null;
    activeGame: GameEntryIdentity | null;
    playerGames: PlayerGameListing[];
    isFullscreenSupported: boolean;
    navigateToLobby: () => void;
    navigateToProfile: () => void;
    openGameFromLobby: (gameId: string) => Promise<unknown>;
    handleLogout: () => void;
    handleFullscreen: () => void;
    onResumePlayerGames: () => void;
}

export const AppHeader = memo(({
    page, locationPath, currentUser, currentGameId, activeGame, playerGames,
    isFullscreenSupported, navigateToLobby, navigateToProfile, openGameFromLobby,
    handleLogout, handleFullscreen, onResumePlayerGames
}: AppHeaderProps) => {
    const userMenuRef = useRef<HTMLDivElement | null>(null);
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
    const showProfileLink = currentUser?.authType === "local" || currentUser?.authType === "oauth";
    const userTurnCount = playerGames.filter((game) => game.isCurrentUserTurn).length;
    const menuGames = useMemo(() => {
        const games = [...playerGames];
        if (page === "game" && currentGameId && activeGame
            && !games.some((game) => game.gameId === currentGameId)) {
            games.push({
                gameId: currentGameId,
                gameSlug: activeGame.slug,
                gameName: activeGame.displayName,
                isCurrentUserTurn: false
            });
        }
        return games.sort(comparePlayerGames);
    }, [activeGame, currentGameId, page, playerGames]);

    useEffect(() => {
        setIsUserMenuOpen(false);
    }, [locationPath, currentUser?.id]);

    useEffect(() => {
        const closeMenu = () => setIsUserMenuOpen(false);
        window.addEventListener("popstate", closeMenu);
        window.addEventListener("hashchange", closeMenu);
        return () => {
            window.removeEventListener("popstate", closeMenu);
            window.removeEventListener("hashchange", closeMenu);
        };
    }, []);

    useEffect(() => {
        if (!isUserMenuOpen) {
            return;
        }
        const closeOnOutsidePointerDown = (event: PointerEvent) => {
            const target = event.target;
            if (target instanceof Node && userMenuRef.current?.contains(target)) {
                return;
            }
            setIsUserMenuOpen(false);
        };
        document.addEventListener("pointerdown", closeOnOutsidePointerDown);
        return () => document.removeEventListener("pointerdown", closeOnOutsidePointerDown);
    }, [isUserMenuOpen]);

    return (
        <header className="hero app-header">
            <div className="hero-header">
                <div className="hero-copy">
                    <div className="brand-row">
                        {currentUser ? (
                            <div className="user-menu-shell" ref={userMenuRef}>
                                <button
                                    type="button"
                                    className="icon-button user-menu-trigger"
                                    aria-label="Menu"
                                    aria-haspopup="menu"
                                    aria-expanded={isUserMenuOpen}
                                    onClick={() => {
                                        onResumePlayerGames();
                                        setIsUserMenuOpen((open) => !open);
                                    }}
                                >
                                    <svg viewBox="0 0 24 24" aria-hidden="true">
                                        <path d="M4 6h16M4 12h16M4 18h16" />
                                    </svg>
                                    {userTurnCount > 0 ? (
                                        <span className="turn-count-badge" aria-hidden="true">{userTurnCount}</span>
                                    ) : null}
                                </button>
                                {isUserMenuOpen ? (
                                    <div className="user-menu-panel" role="menu">
                                        {showProfileLink ? (
                                            page === "profile" ? (
                                                <span className="is-current-page" role="menuitem" aria-current="page">Profile</span>
                                            ) : (
                                                <a
                                                    href="/profile"
                                                    role="menuitem"
                                                    onClick={(event) => {
                                                        event.preventDefault();
                                                        setIsUserMenuOpen(false);
                                                        navigateToProfile();
                                                    }}
                                                >
                                                    Profile
                                                </a>
                                            )
                                        ) : null}
                                        {page === "lobby" ? (
                                            <span className="is-current-page" role="menuitem" aria-current="page">Lobby</span>
                                        ) : (
                                            <a
                                                href="/lobby"
                                                role="menuitem"
                                                onClick={(event) => {
                                                    event.preventDefault();
                                                    setIsUserMenuOpen(false);
                                                    navigateToLobby();
                                                }}
                                            >
                                                Lobby
                                            </a>
                                        )}
                                        <div className="user-menu-separator" role="separator" />
                                        {menuGames.map((game) => {
                                            const isCurrentGame = page === "game" && currentGameId === game.gameId;
                                            const menuItemContent = (
                                                <>
                                                    {game.isCurrentUserTurn ? (
                                                        <span className="your-turn-badge">
                                                            <span>Your</span>
                                                            <span>Turn</span>
                                                        </span>
                                                    ) : null}
                                                    <span>{game.gameName}: {game.gameId}</span>
                                                </>
                                            );
                                            return (
                                                <div className="user-menu-game" key={game.gameId}>
                                                    {isCurrentGame ? (
                                                        <span
                                                            className="is-current-page"
                                                            role="menuitem"
                                                            aria-current="page"
                                                        >
                                                            {menuItemContent}
                                                        </span>
                                                    ) : (
                                                        <a
                                                            href={buildGamePlayPath(game.gameId)}
                                                            role="menuitem"
                                                            onClick={(event) => {
                                                                event.preventDefault();
                                                                setIsUserMenuOpen(false);
                                                                void openGameFromLobby(game.gameId);
                                                            }}
                                                        >
                                                            {menuItemContent}
                                                        </a>
                                                    )}
                                                    <GameLinkCopyButton gameId={game.gameId} gameName={game.gameName} />
                                                </div>
                                            );
                                        })}
                                        {menuGames.length > 0 ? <div className="user-menu-separator" role="separator" /> : null}
                                        <button
                                            type="button"
                                            role="menuitem"
                                            className="user-menu-action"
                                            onClick={() => {
                                                setIsUserMenuOpen(false);
                                                handleLogout();
                                            }}
                                        >
                                            Log Out
                                        </button>
                                    </div>
                                ) : null}
                            </div>
                        ) : null}
                        <h1>
                            <HeaderHome isLogin={page === "login"} onNavigateToLobby={navigateToLobby} />
                        </h1>
                    </div>
                </div>
                <HeaderActions
                    displayName={currentUser?.displayName ?? null}
                    isFullscreenSupported={isFullscreenSupported}
                    onFullscreen={handleFullscreen}
                />
            </div>
        </header>
    );
});
