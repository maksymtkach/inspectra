import { type ButtonHTMLAttributes } from "react";

const VARIANT: Record<string, string> = {
  primary:
    "border border-neutral-950 bg-neutral-950 text-white hover:bg-neutral-800 " +
    "disabled:cursor-not-allowed disabled:border-neutral-300 disabled:bg-transparent disabled:text-neutral-400",
  outline:
    "border border-neutral-300 bg-white text-neutral-700 hover:border-neutral-950 hover:text-neutral-950 " +
    "disabled:cursor-not-allowed disabled:text-neutral-300",
  ghost:
    "border border-transparent text-neutral-500 hover:text-neutral-950 " +
    "disabled:cursor-not-allowed disabled:text-neutral-300",
  danger:
    "border border-neutral-200 text-neutral-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 " +
    "disabled:cursor-not-allowed disabled:text-neutral-300",
};

const SIZE: Record<string, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2.5 text-sm",
  lg: "px-5 py-3 text-base",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      {...props}
      className={`inline-flex items-center justify-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 ${VARIANT[variant]} ${SIZE[size]} ${className}`}
    />
  );
}
