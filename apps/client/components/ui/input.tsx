import { type InputHTMLAttributes, forwardRef } from "react";

export type InputProps = InputHTMLAttributes<HTMLInputElement>;

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className = "", ...props },
  ref
) {
  return (
    <input
      ref={ref}
      {...props}
      className={
        "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 " +
        "placeholder:text-slate-400 transition-all duration-200 " +
        "focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-400/20 focus:shadow-sm " +
        "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 " +
        className
      }
    />
  );
});
