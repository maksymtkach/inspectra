import { type SelectHTMLAttributes, forwardRef } from "react";

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement>;

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className = "", children, ...props },
  ref
) {
  return (
    <select
      ref={ref}
      {...props}
      className={
        "rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 transition-all duration-200 " +
        "focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-400/20 focus:shadow-sm " +
        "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 " +
        className
      }
    >
      {children}
    </select>
  );
});
