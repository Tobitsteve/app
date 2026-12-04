"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Settings,
  Users,
  Tag,
  Bell,
  Plus,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/contexts/UserContext";

type BudgetCategory = {
  id: string;
  name: string;
  display_order: number;
  is_active: boolean;
};

type OrgMember = {
  id: string;
  user_id: string;
  role: string;
  status: string;
  profiles?: { full_name: string; email: string };
};

const DEFAULT_CATEGORIES = [
  "Matériaux",
  "Main-d'œuvre",
  "Transport",
  "Location d'équipements",
  "Sous-traitance",
  "Frais administratifs",
  "Autres",
];

export default function SettingsPage() {
  const { organizationId, isPatron } = useUser();
  const [org, setOrg] = useState<{
    id: string;
    name: string;
    country?: string;
    currency?: string;
    timezone?: string;
    settings?: Record<string, unknown>;
  } | null>(null);
  const [categories, setCategories] = useState<BudgetCategory[]>([]);
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [loading, setLoading] = useState(true);

  // Category dialog
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [catSaving, setCatSaving] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

  // Invite dialog
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("conducteur");
  const [inviteSaving, setInviteSaving] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [company, setCompany] = useState({ name: "", country: "", currency: "", timezone: "" });
  const [companyMsg, setCompanyMsg] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [thresholdMsg, setThresholdMsg] = useState<string | null>(null);

  // Alert thresholds
  const [budgetThreshold, setBudgetThreshold] = useState("80");
  const [stockThreshold, setStockThreshold] = useState("10");
  const [thresholdSaving, setThresholdSaving] = useState(false);

  useEffect(() => {
    async function load() {
      if (!organizationId) {
        setLoading(false);
        return;
      }
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setLoading(false);
          return;
        }

        const { data: membership } = await supabase
          .from("organization_members")
          .select("organization_id, organizations(*)")
          .eq("user_id", user.id)
          .eq("organization_id", organizationId)
          .eq("status", "active")
          .maybeSingle();

        if (membership) {
          const orgRow = (Array.isArray(membership.organizations) ? membership.organizations[0] : membership.organizations) as unknown as {
            id: string; name: string; country?: string; currency?: string; timezone?: string; settings?: Record<string, unknown>;
          };
          setOrg(orgRow);
          setCompany({
            name: orgRow?.name || "",
            country: orgRow?.country || "",
            currency: orgRow?.currency || "XAF",
            timezone: orgRow?.timezone || "Africa/Douala",
          });

          const [catRes, memberRes] = await Promise.all([
            supabase
              .from("budget_categories")
              .select("*")
              .eq("organization_id", membership.organization_id)
              .order("display_order"),
            supabase
              .from("organization_members")
              .select("*, profiles(full_name)")
              .eq("organization_id", membership.organization_id),
          ]);

          if (catRes.data) setCategories(catRes.data as BudgetCategory[]);
          if (memberRes.data) setMembers(memberRes.data as OrgMember[]);

          // Load thresholds from org settings
          if (orgRow?.settings) {
            const s = orgRow?.settings as Record<string, unknown>;
            if (s.budget_threshold) setBudgetThreshold(String(s.budget_threshold));
            if (s.stock_threshold) setStockThreshold(String(s.stock_threshold));
          }
        }
      } catch (err) {
        console.error("Settings load error:", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [organizationId]);

  async function handleAddCategory() {
    const name = newCatName.trim();
    if (!name || !org) return;
    setCatSaving(true);
    setCatError(null);
    const supabase = createClient();

    const { data: newCat, error } = await supabase
      .from("budget_categories")
      .insert({
        organization_id: org.id,
        name,
        display_order: categories.length + 1,
        is_active: true,
      })
      .select()
      .single();

    if (error || !newCat) {
      setCatError(
        error?.code === "23505"
          ? "Cette catégorie existe déjà."
          : "Ajout impossible (droits insuffisants ?)."
      );
    } else {
      setCategories((prev) => [...prev, newCat as BudgetCategory]);
      setNewCatName("");
      setCatDialogOpen(false);
    }
    setCatSaving(false);
  }

  async function handleDeleteCategory(id: string) {
    const supabase = createClient();
    await supabase.from("budget_categories").update({ is_active: false }).eq("id", id);
    setCategories((prev) => prev.filter((c) => c.id !== id));
  }

  async function handleInviteUser() {
    if (!inviteEmail.trim()) return;
    setInviteSaving(true);
    setInviteError(null);
    setInviteLink(null);

    const supabase = createClient();
    if (!org) {
      setInviteError("Aucune entreprise associée");
      setInviteSaving(false);
      return;
    }

    // Le jeton est généré côté base ; seul son hash est stocké. Il n'est montré qu'une fois.
    const { data: token, error } = await supabase.rpc("create_invitation", {
      p_org: org.id,
      p_email: inviteEmail.trim(),
      p_role: inviteRole,
    });

    if (error || !token) {
      setInviteError(
        error?.message.includes("forbidden")
          ? "Seuls le patron et les administrateurs peuvent inviter."
          : "Invitation impossible. Vérifiez l'adresse e-mail."
      );
    } else {
      setInviteLink(`${window.location.origin}/invite/${token}`);
      setInviteEmail("");
    }
    setInviteSaving(false);
  }

  async function handleSaveCompany() {
    setCompanyMsg(null);
    if (!org || company.name.trim().length < 2) {
      setCompanyMsg("Le nom commercial est obligatoire.");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase
      .from("organizations")
      .update({
        name: company.name.trim(),
        country: company.country.trim() || "CM",
        currency: company.currency.trim() || "XAF",
        timezone: company.timezone.trim() || "Africa/Douala",
      })
      .eq("id", org.id);
    setCompanyMsg(error ? "Enregistrement impossible (droits insuffisants ?)." : "Entreprise mise à jour ✓");
  }

  async function handleSaveThresholds() {
    setThresholdMsg(null);
    const budget = parseInt(budgetThreshold, 10);
    const stock = parseInt(stockThreshold, 10);
    if (!org || Number.isNaN(budget) || Number.isNaN(stock) || budget < 1 || budget > 100 || stock < 0) {
      setThresholdMsg("Valeurs invalides : le seuil de budget doit être entre 1 et 100 %.");
      return;
    }
    setThresholdSaving(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("organizations")
      .update({
        settings: {
          ...((org.settings as Record<string, unknown>) || {}),
          budget_threshold: budget,
          stock_threshold: stock,
        },
      })
      .eq("id", org.id);

    setThresholdMsg(error ? "Enregistrement impossible (droits insuffisants ?)." : "Seuils enregistrés ✓");
    setThresholdSaving(false);
  }

  const roleLabels: Record<string, string> = {
    patron: "Patron",
    conducteur: "Conducteur",
    comptable: "Comptable",
    magasinier: "Magasinier",
  };

  if (loading) {
    return <div className="text-muted-foreground">Chargement...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100">
          <Settings className="h-5 w-5 text-gray-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Paramètres</h1>
          <p className="text-sm text-muted-foreground">
            Configuration de l&apos;entreprise et des utilisateurs
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Entreprise */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Entreprise
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Nom commercial</Label>
              <Input value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} placeholder="Nom de l'entreprise" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Pays</Label>
                <Input value={company.country} onChange={(e) => setCompany({ ...company, country: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Devise</Label>
                <Input value={company.currency} onChange={(e) => setCompany({ ...company, currency: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Fuseau horaire</Label>
              <Input value={company.timezone} onChange={(e) => setCompany({ ...company, timezone: e.target.value })} />
            </div>
            <div className="flex items-center gap-3">
              <Button onClick={handleSaveCompany} disabled={!isPatron}>Enregistrer</Button>
              {companyMsg && <span className="text-sm text-muted-foreground" role="status">{companyMsg}</span>}
            </div>
          </CardContent>
        </Card>

        {/* Catégories de budget */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-4 w-4" />
              Catégories de budget
            </CardTitle>
          </CardHeader>
          <CardContent>
            {categories.length === 0 ? (
              <p className="mb-4 text-sm text-muted-foreground">
                Aucune catégorie. Ajoutez-en une.
              </p>
            ) : (
              <div className="mb-4 flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <Badge
                    key={cat.id}
                    variant="secondary"
                    className="flex items-center gap-1"
                  >
                    {cat.name}
                    <button
                      onClick={() => handleDeleteCategory(cat.id)}
                      className="ml-1 rounded-full p-0.5 hover:bg-destructive/20"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            <Dialog open={catDialogOpen} onOpenChange={setCatDialogOpen}>
              <Button variant="outline" size="sm" onClick={() => setCatDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Ajouter une catégorie
              </Button>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Nouvelle catégorie de budget</DialogTitle>
                </DialogHeader>
                {catError && <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{catError}</div>}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="cat_name">Nom de la catégorie *</Label>
                    <Input
                      id="cat_name"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="Ex: Électricité"
                    />
                  </div>
                  <div className="flex justify-end gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCatDialogOpen(false)}
                    >
                      Annuler
                    </Button>
                    <Button
                      onClick={handleAddCategory}
                      disabled={catSaving || !newCatName.trim()}
                    >
                      {catSaving ? "Ajout..." : "Ajouter"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            {categories.length === 0 && (
              <div className="mt-3">
                <p className="mb-2 text-xs text-muted-foreground">
                  Catégories par défaut :
                </p>
                <div className="flex flex-wrap gap-1">
                  {DEFAULT_CATEGORIES.map((c) => (
                    <Badge key={c} variant="outline" className="text-xs">
                      {c}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Utilisateurs */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Utilisateurs
            </CardTitle>
          </CardHeader>
          <CardContent>
            {members.length === 0 ? (
              <p className="mb-4 text-sm text-muted-foreground">
                Aucun utilisateur.
              </p>
            ) : (
              <div className="mb-4 space-y-2">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-md border p-3"
                  >
                    <div>
                      <p className="font-medium text-sm">
                        {m.profiles?.full_name || "Utilisateur"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {roleLabels[m.role] || m.role}
                      </p>
                    </div>
                    <Badge variant={m.status === "active" ? "default" : "secondary"}>
                      {m.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}

            <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
              <Button variant="outline" size="sm" onClick={() => setInviteDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Inviter un utilisateur
              </Button>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Inviter un utilisateur</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  {inviteLink && (
                    <div className="space-y-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm">
                      <p className="font-medium text-emerald-800">Invitation créée (valable 7 jours). Envoyez ce lien à la personne :</p>
                      <div className="flex gap-2">
                        <Input readOnly value={inviteLink} onFocus={(e) => e.currentTarget.select()} />
                        <Button type="button" variant="outline" onClick={() => navigator.clipboard.writeText(inviteLink)}>Copier</Button>
                      </div>
                      <p className="text-xs text-emerald-700">Ce lien ne sera plus affiché. Il ne fonctionne qu&apos;avec l&apos;adresse e-mail invitée.</p>
                    </div>
                  )}
                  {inviteError && (
                    <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                      {inviteError}
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="invite_email">Email *</Label>
                    <Input
                      id="invite_email"
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="utilisateur@exemple.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="invite_role">Rôle</Label>
                    <Select value={inviteRole} onValueChange={(v) => { if (v) setInviteRole(v); }}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="conducteur">Conducteur de travaux</SelectItem>
                        <SelectItem value="comptable">Comptable</SelectItem>
                        <SelectItem value="magasinier">Magasinier</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex justify-end gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setInviteDialogOpen(false)}
                    >
                      Annuler
                    </Button>
                    <Button
                      onClick={handleInviteUser}
                      disabled={inviteSaving || !inviteEmail.trim()}
                    >
                      {inviteSaving ? "Création..." : "Créer l'invitation"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>

        {/* Seuils d&apos;alerte */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4" />
              Seuils d&apos;alerte
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="budget_threshold">
                  Seuil d&apos;alerte budget (%)
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="budget_threshold"
                    type="number"
                    min="0"
                    max="100"
                    value={budgetThreshold}
                    onChange={(e) => setBudgetThreshold(e.target.value)}
                    className="w-24"
                  />
                  <span className="flex items-center text-sm text-muted-foreground">
                    % du budget consommé
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Une alerte sera créée quand les dépenses atteignent ce pourcentage du budget.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="stock_threshold">
                  Seuil d&apos;alerte stock (quantité)
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="stock_threshold"
                    type="number"
                    min="0"
                    value={stockThreshold}
                    onChange={(e) => setStockThreshold(e.target.value)}
                    className="w-24"
                  />
                  <span className="flex items-center text-sm text-muted-foreground">
                    unités restantes
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Une alerte sera créée quand le stock descend sous ce seuil.
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-3">
              {thresholdMsg && <span className="text-sm text-muted-foreground" role="status">{thresholdMsg}</span>}
              <Button onClick={handleSaveThresholds} disabled={thresholdSaving}>
                {thresholdSaving ? "Enregistrement..." : "Enregistrer les seuils"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}