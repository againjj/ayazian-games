import { useEffect, useRef, useState, type PointerEvent } from "react";

import type { ServerGameSnapshot } from "../game-types.js";

interface DragPreview {
    origin: string;
    dx: number;
    dy: number;
}

interface PointerDrag {
    pointerId: number;
    origin: string;
    x: number;
    y: number;
    started: boolean;
    element: HTMLButtonElement;
}

interface BoardDragOptions {
    snapshot: ServerGameSnapshot | null;
    canViewerAct: boolean;
    canDragSquare: (square: string) => boolean;
    onStart: (square: string) => void;
    onDrop: (origin: string, destination: string) => void;
}

export const useBoardDrag = ({ snapshot, canViewerAct, canDragSquare, onStart, onDrop }: BoardDragOptions) => {
    const pointer = useRef<PointerDrag | null>(null);
    const suppressClick = useRef(false);
    const [preview, setPreview] = useState<DragPreview | null>(null);

    const clearDrag = () => {
        const active = pointer.current;
        pointer.current = null;
        setPreview(null);
        if (active?.element.hasPointerCapture?.(active.pointerId)) {
            active.element.releasePointerCapture(active.pointerId);
        }
    };

    useEffect(() => {
        clearDrag();
        return () => {
            const active = pointer.current;
            pointer.current = null;
            if (active?.element.hasPointerCapture?.(active.pointerId)) {
                active.element.releasePointerCapture(active.pointerId);
            }
        };
    }, [snapshot, canViewerAct]);

    return {
        preview,
        shouldSuppressClick: (detail: number) => suppressClick.current && detail > 0,
        onPointerDown: (event: PointerEvent<HTMLButtonElement>, origin: string) => {
            if (pointer.current || !event.isPrimary || event.button !== 0) return;
            suppressClick.current = false;
            if (!canDragSquare(origin)) return;
            pointer.current = {
                pointerId: event.pointerId, origin, x: event.clientX, y: event.clientY,
                started: false, element: event.currentTarget
            };
            event.currentTarget.setPointerCapture?.(event.pointerId);
        },
        onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
            const active = pointer.current;
            if (!active || active.pointerId !== event.pointerId) return;
            const dx = event.clientX - active.x;
            const dy = event.clientY - active.y;
            if (!active.started) {
                if (Math.hypot(dx, dy) < 6) return;
                active.started = true;
                suppressClick.current = true;
                onStart(active.origin);
            }
            setPreview({ origin: active.origin, dx, dy });
        },
        onPointerUp: (event: PointerEvent<HTMLButtonElement>) => {
            const active = pointer.current;
            if (!active || active.pointerId !== event.pointerId) return;
            if (active.started) {
                const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLButtonElement>("[data-square]");
                if (target && target.closest(".board") === active.element.closest(".board")) {
                    onDrop(active.origin, target.dataset.square!);
                }
            }
            clearDrag();
        },
        onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => {
            if (pointer.current?.pointerId === event.pointerId) clearDrag();
        }
    };
};
