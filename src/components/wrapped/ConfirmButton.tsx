"use client";

import { useState } from "react";

/** Two-step destructive action: the first click arms, the second confirms. */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  className = "btn btn-ghost btn-sm",
  confirmClassName = "btn btn-primary btn-sm",
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  className?: string;
  confirmClassName?: string;
}) {
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return (
      <button type="button" onClick={() => setArmed(true)} className={className}>
        {label}
      </button>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => {
          setArmed(false);
          onConfirm();
        }}
        className={confirmClassName}
      >
        {confirmLabel}
      </button>
      <button
        type="button"
        onClick={() => setArmed(false)}
        className="btn btn-ghost btn-sm"
      >
        Cancel
      </button>
    </span>
  );
}
