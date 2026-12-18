import { translateInterface } from "@/lib/translations";
import { Button } from "@/components/ui/button";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "ar" | "en";
type Ctx = { lang: Lang; setLang: (l: Lang) => void; tr: (ar: string, en?: string) => string };
const LangContext = createContext<Ctx>({ lang: "ar", setLang: () => {}, tr: (ar) => ar });

/** Pick the English value when the language is English and it is filled, else Arabic. */
export function pickLang(lang: Lang, ar: string, en?: string | null) {
  return lang === "en" && en && en.trim() ? en : ar;
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ar");
  useEffect(() => {
    const saved = (() => { try { return localStorage.getItem("lailatna-lang"); } catch { return null; } })();
    if (saved === "en" || saved === "ar") setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  const setLang = (l: Lang) => {
    setLangState(l);
    try { localStorage.setItem("lailatna-lang", l); } catch { /* In-memory switching still works. */ }
  };
  return (
    <LangContext.Provider value={{ lang, setLang, tr: (ar, en) => (lang === "en" ? (en ?? translateInterface(ar)) : ar) }}>
      {children}
    </LangContext.Provider>
  );
}
export const useLang = () => useContext(LangContext);

export function LangSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang } = useLang();
  return (
    <div className={`lang-switch ${className}`} role="group" aria-label="Language">
      <Button variant="ghost" size="sm" type="button" aria-pressed={lang === "ar"} className={lang === "ar" ? "on" : ""} onClick={() => setLang("ar")}>عربي</Button>
      <Button variant="ghost" size="sm" type="button" aria-pressed={lang === "en"} className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>EN</Button>
    </div>
  );
}
