import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Building2,
  Check,
  ClipboardList,
  Package,
  ShieldCheck,
  Smartphone,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";
import { BRAND } from "@/constants/brand";

const FEATURES = [
  {
    icon: Building2,
    title: "Chantiers",
    description: "Créez et suivez chacun de vos chantiers : statut, client, dates, avancement.",
    tint: "bg-primary-50 text-primary-700",
  },
  {
    icon: Wallet,
    title: "Finances",
    description: "Budget prévu contre dépenses réelles, par catégorie, en FCFA.",
    tint: "bg-emerald-50 text-emerald-700",
  },
  {
    icon: Package,
    title: "Stocks",
    description: "Matériaux, fournisseurs, mouvements et alertes quand le seuil est atteint.",
    tint: "bg-accent-50 text-accent-700",
  },
  {
    icon: ClipboardList,
    title: "Tâches",
    description: "Planifiez les travaux, assignez-les et repérez ce qui est bloqué.",
    tint: "bg-violet-50 text-violet-700",
  },
  {
    icon: Users,
    title: "Personnel",
    description: "Ouvriers, présences et paiements : journalier, forfait ou mensuel.",
    tint: "bg-teal-50 text-teal-700",
  },
  {
    icon: BarChart3,
    title: "Rapports",
    description: "Exportez vos chiffres en PDF et Excel pour vos clients et partenaires.",
    tint: "bg-rose-50 text-rose-700",
  },
];

const STEPS = [
  { n: "01", title: "Créez votre entreprise", text: "Inscrivez-vous et configurez votre société en quelques minutes." },
  { n: "02", title: "Ouvrez vos chantiers", text: "Ajoutez budget, équipe et stocks pour chaque chantier." },
  { n: "03", title: "Pilotez au quotidien", text: "Dépenses, présences, avancement : tout est à jour, en un coup d'œil." },
];

const PREVIEW_PROJECTS = [
  { name: "Villa R+1 — Bonamoussadi", progress: 72, tone: "bg-accent-500" },
  { name: "Entrepôt — Zone industrielle", progress: 45, tone: "bg-primary-500" },
  { name: "Réfection route communale", progress: 90, tone: "bg-emerald-500" },
];

export default function Home() {
  return (
    <main className="min-h-screen">
      {/* ───── Hero ───── */}
      <section className="bg-hero relative overflow-hidden text-white">
        <div className="bg-blueprint absolute inset-0" aria-hidden />

        <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Logo tone="light" />
          <nav className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" className="text-white hover:bg-white/10 hover:text-white">
                Se connecter
              </Button>
            </Link>
            <Link href="/signup" className="hidden sm:block">
              <Button variant="accent">Essayer gratuitement</Button>
            </Link>
          </nav>
        </header>

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 pb-24 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-primary-100 backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-accent-400" />
              La gestion BTP pensée pour les petites entreprises
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Chaque chantier
              <br />
              <span className="text-accent-400">sous contrôle.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-primary-100">
              {BRAND.description}
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/signup">
                <Button size="lg" variant="accent" className="w-full sm:w-auto">
                  Commencer gratuitement
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white sm:w-auto"
                >
                  Se connecter
                </Button>
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-primary-200">
              {["Multi-chantiers", "FCFA & Mobile Money", "Accès par rôle"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-accent-400" />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Aperçu de l&apos;application */}
          <div className="animate-fade-up delay-2 relative">
            <div className="animate-float rounded-2xl border border-white/10 bg-white/95 p-4 text-foreground shadow-2xl shadow-black/40 backdrop-blur">
              <div className="mb-4 flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <span className="ml-3 text-xs font-medium text-muted-foreground">Tableau de bord</span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  ["Chantiers actifs", "3"],
                  ["Budget", "48 M"],
                  ["Alertes", "2"],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-muted p-3">
                    <div className="text-[0.7rem] text-muted-foreground">{label}</div>
                    <div className="mt-1 font-heading text-xl font-bold text-primary-900">{value}</div>
                  </div>
                ))}
              </div>
              <div className="mt-4 space-y-3 rounded-xl border p-3">
                {PREVIEW_PROJECTS.map((p) => (
                  <div key={p.name}>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <span className="font-medium">{p.name}</span>
                      <span className="text-muted-foreground">{p.progress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div className={`h-full rounded-full ${p.tone}`} style={{ width: `${p.progress}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="absolute -bottom-5 -left-4 hidden items-center gap-2 rounded-xl bg-accent-500 px-4 py-2.5 text-sm font-semibold shadow-xl sm:flex">
              <ShieldCheck className="h-4 w-4" />
              Données sécurisées par entreprise
            </div>
          </div>
        </div>
      </section>

      {/* ───── Fonctionnalités ───── */}
      <section className="mx-auto max-w-6xl px-6 py-24">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-accent-600">Fonctionnalités</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary-900 sm:text-4xl">
            Tout ce qu&apos;il faut pour piloter votre entreprise
          </h2>
          <p className="mt-4 text-muted-foreground">
            Fini les cahiers, les feuilles Excel et les messages perdus : une seule plateforme, claire et fiable.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="card-lift rounded-2xl border bg-card p-6">
                <div className={`mb-5 flex h-12 w-12 items-center justify-center rounded-xl ${f.tint}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-semibold text-primary-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ───── Comment ça marche ───── */}
      <section className="border-y bg-card">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="text-center text-3xl font-bold tracking-tight text-primary-900">
            Opérationnel en trois étapes
          </h2>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="relative">
                <div className="font-heading text-5xl font-extrabold text-accent-200">{s.n}</div>
                <h3 className="mt-2 text-lg font-semibold text-primary-900">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───── Appel final ───── */}
      <section className="mx-auto max-w-6xl px-6 py-24">
        <div className="bg-hero relative overflow-hidden rounded-3xl px-8 py-14 text-center text-white sm:px-14">
          <div className="bg-blueprint absolute inset-0" aria-hidden />
          <div className="relative">
            <Smartphone className="mx-auto mb-4 h-8 w-8 text-accent-400" />
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Prenez la main sur vos chantiers dès aujourd&apos;hui
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-primary-100">
              Créez votre compte en une minute et ouvrez votre premier chantier.
            </p>
            <Link href="/signup" className="mt-8 inline-block">
              <Button size="lg" variant="accent">
                Créer mon compte
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row">
          <Logo showSlogan />
          <p className="text-sm text-muted-foreground">© 2026 BuildTrack — Gestion de chantiers BTP</p>
        </div>
      </footer>
    </main>
  );
}
