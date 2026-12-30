export const pendingResponseTitle = (count: number): string =>
    count === 0 ? "Move pending" : count === 1 ? "Capture pending" : "Captures pending";

export const pendingResponseMessage = (count: number): string =>
    count === 0
        ? "Your move is waiting for the opponent's response."
        : count === 1
            ? "Your capture is waiting for the opponent's response."
            : "Your captures are waiting for the opponent's response.";

export const botResponseStatus = (botName: string, count: number): string =>
    `${botName} is responding to the pending ${count === 0 ? "move" : count === 1 ? "capture" : "captures"}...`;

export const declinedCaptureMessage = (count: number): string =>
    `You declined to capture your opponent's piece. Your move was undone because your opponent marked ${
        count === 1 ? "a capture" : "captures"
    }. It's still your turn.`;
