import { loginInputSchema } from "@centro-agatha/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, LogIn } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { Field, FormAlert, TextInput } from "../../components/forms";
import { Button } from "../../components/ui";
import { ApiRequestError } from "../../lib/api";
import { adminApi } from "../api";
import { adminKeys, useAdminMe } from "../hooks";

/** Solo se aceptan rutas internas del panel como destino tras iniciar sesión. */
function safeNext(value: string | null): string {
  return value && value.startsWith("/admin") && !value.startsWith("//") ? value : "/admin";
}

export default function LoginPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useAdminMe();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const login = useMutation({
    mutationFn: adminApi.login,
    onSuccess: (admin) => {
      queryClient.setQueryData(adminKeys.me, admin);
      void navigate(next, { replace: true });
    },
  });

  if (me.isSuccess) return <Navigate to={next} replace />;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = loginInputSchema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as "email" | "password";
        fieldErrors[key] ??= issue.message;
      }
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    login.mutate(parsed.data);
  };

  const errorMessage =
    login.error instanceof ApiRequestError
      ? login.error.status === 429
        ? "Demasiados intentos. Espera un minuto e inténtalo de nuevo."
        : login.error.message
      : login.error
        ? "No pudimos conectar con el servidor."
        : undefined;

  return (
    <div lang="es" className="grid min-h-dvh place-items-center bg-blush px-4 py-10 text-plum">
      <title>Iniciar sesión · Panel Centro Agatha</title>
      <meta name="robots" content="noindex, nofollow" />
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3">
          <img src="/illustrations/logo-mark.webp" alt="" className="h-12 w-12" />
          <p className="font-display text-2xl">Centro Agatha</p>
        </div>
        <form
          noValidate
          onSubmit={submit}
          className="space-y-5 rounded-3xl bg-white p-6 shadow-soft sm:p-8"
        >
          <div className="flex items-center gap-3">
            <LockKeyhole aria-hidden="true" className="h-6 w-6 text-lilac-deep" />
            <h1 className="text-3xl">Panel de administración</h1>
          </div>
          <Field label="Correo" error={errors.email}>
            {(p) => (
              <TextInput
                {...p}
                invalid={p["aria-invalid"]}
                type="email"
                autoComplete="username"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            )}
          </Field>
          <Field label="Contraseña" error={errors.password}>
            {(p) => (
              <TextInput
                {...p}
                invalid={p["aria-invalid"]}
                type="password"
                autoComplete="current-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            )}
          </Field>
          {errorMessage && <FormAlert>{errorMessage}</FormAlert>}
          <Button type="submit" className="w-full" disabled={login.isPending}>
            <LogIn aria-hidden="true" className="h-5 w-5" />
            {login.isPending ? "Ingresando…" : "Ingresar"}
          </Button>
          <p className="text-center text-xs text-plum/60">
            Proyecto de portafolio — no es el sitio oficial del centro.
          </p>
        </form>
      </div>
    </div>
  );
}
