import { type RefObject } from "react";
interface FullscreenResult {
    ok: boolean;
    message?: string;
}
interface FullscreenControls {
    isSupported: boolean;
    isFullscreen: boolean;
    enterFullscreen: () => Promise<FullscreenResult>;
    exitFullscreen: () => Promise<FullscreenResult>;
    toggleFullscreen: () => Promise<FullscreenResult>;
}
export declare const useFullscreen: (targetRef: RefObject<HTMLElement | null>) => FullscreenControls;
export {};
