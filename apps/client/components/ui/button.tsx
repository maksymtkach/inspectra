import { type ButtonHTMLAttributes } from "react";

const VARIANT: Record<string, string> = {
  primary:
    "rounded-xl bg-teal-600 text-white shadow-sm hover:bg-teal-700 hover:shadow-md active:scale-[0.98] " +
    "disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:scale-100",
  outline:
    "rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-teal-300 hover:text-teal-700 hover:shadow-md " +
    "disabled:cursor-not-allowed disabled:text-slate-300 disabled:shadow-none",
  ghost:
    "rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 " +
    "disabled:cursor-not-allowed disabled:text-slate-300",
  danger:
    "rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:border-red-300 hover:text-red-700 " +
    "disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-white disabled:text-slate-300",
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
      className={`inline-flex items-center justify-center font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 ${VARIANT[variant]} ${SIZE[size]} ${className}`}
    />
  );
}
