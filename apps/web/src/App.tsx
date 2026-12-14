import { PORTFOLIO_DISCLAIMER } from "@centro-agatha/shared";
import { ApiStatus } from "./components/ApiStatus";

/**
 * Pantalla temporal de la fase 0: confirma que web, API y base de datos se conectan.
 * Se reemplaza por el sitio completo en la fase 3.
 */
export default function App() {
  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-8 px-6 py-16 text-center">
        <img
          src="/logo-centro-agatha.png"
          alt="Logo de Centro Agatha"
          width={240}
          height={221}
          className="h-auto w-52 sm:w-60"
        />
        <div className="space-y-3">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Centro Agatha</h1>
          <p className="text-lg">Acompañar tu salud mental desde la armonía</p>
        </div>
        <blockquote className="rounded-lg bg-white px-6 py-5 text-left shadow-sm">
          <p>
            “La Psicoterapia es una confrontación con uno mismo, donde más que una lucha, ha de
            haber una reconciliación”
          </p>
          <footer className="mt-2 text-right text-sm opacity-80">— Viktor Frankl</footer>
        </blockquote>
        <ApiStatus />
        <p className="text-sm opacity-80">Sitio en construcción · Fase 0</p>
      </main>
      <footer className="bg-plum px-6 py-4 text-center text-sm text-white">
        {PORTFOLIO_DISCLAIMER.es}
      </footer>
    </div>
  );
}
