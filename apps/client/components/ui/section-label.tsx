import { type HTMLAttributes } from "react";

export interface SectionLabelProps extends HTMLAttributes<HTMLDivElement> {
  as?: "div" | "h2" | "h3" | "h4";
}

export function SectionLabel({
  as: Tag = "div",
  className = "",
  children,
  ...props
}: SectionLabelProps) {
  return (
    <Tag
      {...(props as HTMLAttributes<HTMLElement>)}
      className={`text-xs font-semibold uppercase tracking-widest text-slate-400 ${className}`}
    >
      {children}
    </Tag>
  );
}
