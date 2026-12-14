/** Enlaces de la navegación principal (los usan la cabecera y el footer). */
export const NAV_ITEMS = [
  { to: "/", key: "nav.home", end: true },
  { to: "/terapeutas", key: "nav.therapists", end: false },
  { to: "/encuentra-tu-terapeuta", key: "nav.match", end: false },
  { to: "/blog", key: "nav.blog", end: false },
  { to: "/contacto", key: "nav.contact", end: false },
] as const;
