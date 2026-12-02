import type { ReactNode } from "react";

interface CatalogPageHeaderProps {
  title: string;
  subtitle?: string;
  /** Buttons / search form shown on the right side */
  children?: ReactNode;
}

export default function CatalogPageHeader({
  title,
  subtitle,
  children,
}: CatalogPageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
      <div>
        <h2 className="font-[family-name:var(--font-poppins)] text-5xl font-black leading-none tracking-tight text-white sm:text-6xl">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-3 text-sm text-slate-400">
            {subtitle}
          </p>
        )}
      </div>

      {children && (
        <div className="flex flex-wrap items-center gap-2.5">{children}</div>
      )}
    </div>
  );
}
