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
      className={`font-mono text-xs uppercase tracking-[0.16em] text-neutral-500 ${className}`}
    >
      {children}
    </Tag>
  );
}
