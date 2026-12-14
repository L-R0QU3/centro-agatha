import { AnimatePresence, motion } from "framer-motion";
import { CalendarHeart, Menu, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useLocation } from "react-router";
import { ButtonLink, Container } from "../ui";
import { LanguageToggle } from "./LanguageToggle";
import { NAV_ITEMS } from "./nav";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 transition hover:bg-white/70 ${
    isActive ? "bg-white font-semibold text-plum shadow-sm" : "text-plum/85"
  }`;

export function Header() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  // El menú móvil queda "abierto en una ruta": al navegar a otra se cierra solo, sin efectos.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;

  return (
    <header className="sticky top-0 z-40 border-b border-lilac/40 bg-blush/85 backdrop-blur-md">
      <Container className="flex h-18 items-center justify-between gap-4">
        <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Centro Agatha">
          <img
            src="/illustrations/logo-mark.webp"
            alt=""
            width={44}
            height={46}
            className="h-11 w-auto"
          />
          <span className="font-display text-xl leading-none">Centro Agatha</span>
        </Link>

        <nav aria-label={t("a11y.mainNav")} className="hidden lg:block">
          <ul className="flex items-center gap-1 text-[15px]">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} className={linkClass}>
                  {t(item.key)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <LanguageToggle />
          <ButtonLink to="/agenda" className="px-4 py-2.5 text-[15px]">
            <CalendarHeart aria-hidden="true" className="h-4 w-4" />
            {t("nav.book")}
          </ButtonLink>
        </div>

        <button
          type="button"
          className="rounded-lg p-2 lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? t("a11y.closeMenu") : t("a11y.openMenu")}
          onClick={() => setOpenAt(open ? null : pathname)}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </Container>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden border-t border-lilac/40 bg-blush lg:hidden"
          >
            <Container className="flex flex-col gap-4 py-5">
              <nav aria-label={t("a11y.mainNav")}>
                <ul className="flex flex-col gap-1 text-lg">
                  {NAV_ITEMS.map((item) => (
                    <li key={item.to}>
                      <NavLink to={item.to} end={item.end} className={linkClass}>
                        {t(item.key)}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className="flex items-center justify-between gap-3">
                <LanguageToggle />
                <ButtonLink to="/agenda">
                  <CalendarHeart aria-hidden="true" className="h-4 w-4" />
                  {t("nav.book")}
                </ButtonLink>
              </div>
            </Container>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
