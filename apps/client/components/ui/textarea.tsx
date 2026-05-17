import { type TextareaHTMLAttributes, forwardRef } from "react";

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className = "", ...props },
  ref
) {
  return (
    <textarea
      ref={ref}
      {...props}
      className={
        "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 " +
        "placeholder:text-slate-400 transition-all duration-200 resize-y " +
        "focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-400/20 focus:shadow-sm " +
        "disabled:cursor-not-allowed disabled:bg-slate-50 " +
        className
      }
    />
  );
});
