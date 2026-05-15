import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumbs({ items, className = "" }: BreadcrumbsProps) {
  return (
    <nav className={`flex items-center gap-1.5 text-xs text-neutral-400 ${className}`}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <span key={index} className="flex items-center gap-1.5">
            {index > 0 && <ChevronRight size={12} className="shrink-0" />}
            {item.href && !isLast ? (
              <Link href={item.href} className="hover:text-neutral-950 transition-colors">
                {item.label}
              </Link>
            ) : (
              <span className={isLast ? "text-neutral-600" : ""}>{item.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
