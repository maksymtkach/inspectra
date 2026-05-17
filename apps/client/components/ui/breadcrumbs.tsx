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
    <nav className={`flex items-center gap-1.5 text-sm text-slate-500 ${className}`}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <span key={index} className="flex items-center gap-1.5">
            {index > 0 && <ChevronRight size={13} className="shrink-0 text-slate-400" />}
            {item.href && !isLast ? (
              <Link href={item.href} className="transition-colors hover:text-teal-600">
                {item.label}
              </Link>
            ) : (
              <span className={isLast ? "text-slate-800 font-semibold" : ""}>{item.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
