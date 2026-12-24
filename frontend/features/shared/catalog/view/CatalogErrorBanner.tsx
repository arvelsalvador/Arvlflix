interface CatalogErrorBannerProps {
  message: string;
}

export default function CatalogErrorBanner({
  message,
}: CatalogErrorBannerProps) {
  return (
    <div
      role="alert"
      className="rounded-[var(--arvl-radius-lg)] bg-red-500/10 border-[1.7px] border-red-500/30 px-5 py-4 text-sm text-red-300 mb-6"
    >
      {message}
    </div>
  );
}
