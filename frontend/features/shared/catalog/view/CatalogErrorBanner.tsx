interface CatalogErrorBannerProps {
  message: string;
}

export default function CatalogErrorBanner({
  message,
}: CatalogErrorBannerProps) {
  return (
    <div
      role="alert"
      className="rounded-2xl bg-red-500/10 border border-red-500/25 px-5 py-4 text-sm text-red-300 mb-6"
    >
      {message}
    </div>
  );
}
