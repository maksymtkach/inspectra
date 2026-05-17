import { type HTMLAttributes } from "react";

const VARIANT: Record<string, string> = {
  ai: "border-red-200 bg-red-50 text-red-700",
  human: "border-green-200 bg-green-50 text-green-700",
  uncertain: "border-amber-200 bg-amber-50 text-amber-700",
  paste: "border-orange-200 bg-orange-50 text-orange-600",
  success: "border-green-200 bg-green-50 text-green-700",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
  neutral: "border-slate-200 bg-slate-50 text-slate-600",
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${VARIANT[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
