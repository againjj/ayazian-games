import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { copyGameLink } from "../../main/frontend/helpers/copyGameLink.js";
import { GameLinkCopyButton } from "../../main/frontend/components/GameLinkCopyButton.js";

const readBlob = (blob: Blob): Promise<string> => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(blob);
});

const installClipboard = (write = vi.fn().mockResolvedValue(undefined)) => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { write, writeText } });
    vi.stubGlobal("ClipboardItem", class {
        constructor(public data: Record<string, Blob>) {}
    });
    return { write, writeText };
};

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe("game link clipboard", () => {
    test("writes the menu label as a rich link and includes the formatted plain text", async () => {
        const { write, writeText } = installClipboard();
        await copyGameLink("Ravens and Dragons", "CPQR56H");
        const item = write.mock.calls[0][0][0] as { data: Record<string, Blob> };
        const url = `${window.location.origin}/g/CPQR56H`;
        expect(await readBlob(item.data["text/html"])).toBe(
            `<a href="${url}">Ravens and Dragons: CPQR56H</a>`
        );
        expect(await readBlob(item.data["text/plain"])).toBe(`Ravens and Dragons: CPQR56H (${url})`);
        expect(writeText).not.toHaveBeenCalled();
    });

    test("escapes rich text and encodes game IDs", async () => {
        const { write } = installClipboard();
        await copyGameLink('<Game & "friends">', "A/B");
        const item = write.mock.calls[0][0][0] as { data: Record<string, Blob> };
        expect(await readBlob(item.data["text/html"])).toBe(
            `<a href="${window.location.origin}/g/A%2FB">&lt;Game &amp; "friends"&gt;: A/B</a>`
        );
    });

    test.each(["missing writer", "missing item", "rejected write"])("falls back for %s", async (reason) => {
        const { writeText } = installClipboard(
            reason === "rejected write" ? vi.fn().mockRejectedValue(new Error("Denied")) : vi.fn()
        );
        if (reason === "missing writer") Object.assign(navigator.clipboard, { write: undefined });
        if (reason === "missing item") vi.stubGlobal("ClipboardItem", undefined);
        await copyGameLink("Ravens and Dragons", "CPQR56H");
        expect(writeText).toHaveBeenCalledWith(
            `Ravens and Dragons: CPQR56H (${window.location.origin}/g/CPQR56H)`
        );
    });

    test.each([false, true])("shows the result icon for one second; failure: %s", async (fails) => {
        vi.useFakeTimers();
        const { writeText } = installClipboard();
        vi.stubGlobal("ClipboardItem", undefined);
        if (fails) writeText.mockRejectedValue(new Error("Denied"));
        render(<GameLinkCopyButton gameName="Game" gameId="ID" />);
        expect(screen.getByRole("img", { name: "Copy link" })).toBeInTheDocument();
        await act(async () => { fireEvent.click(screen.getByRole("button")); });
        expect(writeText).toHaveBeenCalled();
        expect(screen.getByRole("img", { name: fails ? "Copy failed" : "Link copied" })).toBeInTheDocument();
        expect(screen.getByRole("button")).toHaveTextContent("");
        expect(screen.queryByRole("status")).not.toBeInTheDocument();
        act(() => vi.advanceTimersByTime(999));
        expect(screen.queryByRole("img", { name: "Copy link" })).not.toBeInTheDocument();
        act(() => vi.advanceTimersByTime(1));
        expect(screen.getByRole("img", { name: "Copy link" })).toBeInTheDocument();
    });

    test.each([false, true])("a repeat copy restarts the timer; first attempt fails: %s", async (fails) => {
        vi.useFakeTimers();
        const { writeText } = installClipboard();
        vi.stubGlobal("ClipboardItem", undefined);
        if (fails) writeText.mockRejectedValueOnce(new Error("Denied"));
        render(<GameLinkCopyButton gameName="Game" gameId="ID" />);
        const button = screen.getByRole("button");
        await act(async () => { fireEvent.click(button); });
        act(() => vi.advanceTimersByTime(500));
        await act(async () => { fireEvent.click(button); });
        expect(writeText).toHaveBeenCalledTimes(2);
        act(() => vi.advanceTimersByTime(500));
        expect(screen.getByRole("img", { name: "Link copied" })).toBeInTheDocument();
        act(() => vi.advanceTimersByTime(500));
        expect(screen.getByRole("img", { name: "Copy link" })).toBeInTheDocument();
    });

    test("unmounting clears the feedback timer", async () => {
        vi.useFakeTimers();
        installClipboard();
        const { unmount } = render(<GameLinkCopyButton gameName="Game" gameId="ID" />);
        await act(async () => { fireEvent.click(screen.getByRole("button")); });
        expect(vi.getTimerCount()).toBe(1);
        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    test("an unavailable clipboard shows the failure icon", async () => {
        vi.stubGlobal("navigator", {});
        render(<GameLinkCopyButton gameName="Game" gameId="ID" />);
        await act(async () => { fireEvent.click(screen.getByRole("button")); });
        expect(screen.getByRole("img", { name: "Copy failed" })).toBeInTheDocument();
        expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });
});
