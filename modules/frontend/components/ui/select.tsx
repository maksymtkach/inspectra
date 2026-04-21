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
        "border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-950 " +
        "focus:border-neutral-950 focus:outline-none " +
        "disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-400 " +
        className
      }
    >
      {children}
    </select>
  );
});
