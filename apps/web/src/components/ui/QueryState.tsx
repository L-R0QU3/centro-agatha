import { CloudOff, RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from ".";

/** Esqueleto de carga accesible. */
export function LoadingBlock({ className = "h-40" }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <div role="status" className={`animate-pulse rounded-2xl bg-white/70 ${className}`}>
      <span className="sr-only">{t("common.loading")}</span>
    </div>
  );
}

/** Mensaje de error con opción de reintentar. */
export function ErrorBlock({ onRetry }: { onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-2xl bg-white px-6 py-10 text-center shadow-soft"
    >
      <CloudOff aria-hidden="true" className="h-8 w-8 text-lilac-deep" />
      <p className="font-display text-xl">{t("common.errorTitle")}</p>
      <p className="max-w-md text-plum/80">{t("common.errorText")}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          <RotateCw aria-hidden="true" className="h-4 w-4" />
          {t("common.retry")}
        </Button>
      )}
    </div>
  );
}
