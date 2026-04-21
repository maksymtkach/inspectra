import { type HTMLAttributes } from "react";

const VARIANT: Record<string, string> = {
  ai: "border-red-200 bg-red-50 text-red-700",
  human: "border-green-200 bg-green-50 text-green-700",
  uncertain: "border-yellow-200 bg-yellow-50 text-yellow-700",
  paste: "border-orange-200 bg-orange-50 text-orange-600",
  success: "border-green-200 bg-green-50 text-green-700",
  warning: "border-yellow-200 bg-yellow-50 text-yellow-700",
  neutral: "border-neutral-200 bg-neutral-50 text-neutral-600",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: "ai" | "human" | "uncertain" | "paste" | "success" | "warning" | "neutral";
}

export function Badge({
  variant = "neutral",
  className = "",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      {...props}
      className={`inline-flex items-center gap-1.5 border px-2 py-1 text-xs font-medium ${VARIANT[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
