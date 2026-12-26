import type { ReactNode } from "react";

interface StatusBannerProps {
    text: string;
    action?: ReactNode;
}

export const StatusBanner = ({ text, action }: StatusBannerProps) => (
    <p id="status" className="status" aria-live="polite">
        <span>{text}</span>
        {action}
    </p>
);
