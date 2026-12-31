import type { ReactNode } from "react";

interface WrappingSelectProps {
    selectedLabel: string;
    children: ReactNode;
}

export const WrappingSelect = ({ selectedLabel, children }: WrappingSelectProps) => (
    <div className="select-shell wrapping-select">
        <span className="select-value" aria-hidden="true">{selectedLabel}</span>
        {children}
    </div>
);
