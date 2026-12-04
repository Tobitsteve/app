import { cn } from "@/lib/utils";
import { BRAND } from "@/constants/brand";

type Tone = "dark" | "light";

/**
 * Symbole BuildTrack : trois colonnes de briques qui montent comme un
 * chantier qui avance — la brique orange au sommet est l'objectif atteint.
 * tone="dark"  → pour fonds clairs (carré marine)
 * tone="light" → pour fonds marine (carré blanc)
 */
export function LogoMark({
  className,
  tone = "dark",
}: {
  className?: string;
  tone?: Tone;
}) {
  const square = tone === "dark" ? "#14284F" : "#FFFFFF";
  const brick = tone === "dark" ? "#FFFFFF" : "#14284F";
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn("h-9 w-9 shrink-0", className)}
      role="img"
      aria-label="Logo BuildTrack"
    >
      <rect width="48" height="48" rx="12" fill={square} />
      {/* colonne 1 */}
      <rect x="9" y="30" width="8" height="7" rx="1.6" fill={brick} />
      {/* colonne 2 */}
      <rect x="20" y="30" width="8" height="7" rx="1.6" fill={brick} />
      <rect x="20" y="21" width="8" height="7" rx="1.6" fill={brick} />
      {/* colonne 3 */}
      <rect x="31" y="30" width="8" height="7" rx="1.6" fill={brick} />
      <rect x="31" y="21" width="8" height="7" rx="1.6" fill={brick} />
      <rect x="31" y="12" width="8" height="7" rx="1.6" fill="#F97316" />
    </svg>
  );
}

export function Logo({
  tone = "dark",
  showSlogan = false,
  className,
}: {
  tone?: Tone;
  showSlogan?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark tone={tone} />
      <div className="leading-none">
        <div
          className={cn(
            "font-heading text-xl font-bold tracking-tight",
            tone === "dark" ? "text-primary-900" : "text-white"
          )}
        >
          Build<span className={tone === "dark" ? "text-accent-600" : "text-accent-400"}>Track</span>
        </div>
        {showSlogan && (
          <div
            className={cn(
              "mt-1 text-[0.68rem] font-medium tracking-wide",
              tone === "dark" ? "text-muted-foreground" : "text-primary-200"
            )}
          >
            {BRAND.slogan}
          </div>
        )}
      </div>
    </div>
  );
}
