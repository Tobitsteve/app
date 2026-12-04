import { HardHat, LineChart, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { BRAND } from "@/constants/brand";

const POINTS = [
  { icon: HardHat, text: "Tous vos chantiers, budgets et équipes au même endroit" },
  { icon: LineChart, text: "Dépenses réelles contre budget, en temps réel" },
  { icon: ShieldCheck, text: "Accès sécurisé et limité selon le rôle de chacun" },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      {/* Panneau de marque */}
      <aside className="bg-hero relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="bg-blueprint absolute inset-0" aria-hidden />
        <div className="relative">
          <Logo tone="light" />
        </div>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">
            Chaque chantier
            <br />
            <span className="text-accent-400">sous contrôle.</span>
          </h2>
          <p className="mt-4 text-primary-100">{BRAND.tagline}</p>
          <ul className="mt-10 space-y-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm text-primary-100">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-accent-400">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="pt-2">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-primary-300">© 2026 BuildTrack</p>
      </aside>

      {/* Formulaire */}
      <div className="flex items-center justify-center p-6">
        <div className="animate-fade-up w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo showSlogan />
          </div>
          <div className="rounded-2xl border bg-card p-7 shadow-xl shadow-primary-900/5 sm:p-8">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
