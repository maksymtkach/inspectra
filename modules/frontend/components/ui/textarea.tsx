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
        "w-full border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-950 " +
        "placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none " +
        "disabled:cursor-not-allowed disabled:bg-neutral-50 resize-y " +
        className
      }
    />
  );
});
