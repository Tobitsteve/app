"use client";

import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, XCircle, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function AcceptInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "checking" | "ok" | "error">("idle");
  const [message, setMessage] = useState("");
  const [supabase] = useState(() => createClient());

  async function handleAccept() {
    setStatus("checking");
    setMessage("");

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setStatus("error");
        setMessage("Connectez-vous ou créez un compte avec l'email invité, puis revenez.");
        return;
      }

      const res = await fetch("/api/client/accept-invitation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        setStatus("error");
        setMessage(data.error || "Impossible d'accepter l'invitation.");
        return;
      }

      setStatus("ok");
      setMessage("Invitation acceptée ! Vous avez accès à votre chantier.");
      setTimeout(() => router.push("/client"), 1500);
    } catch {
      setStatus("error");
      setMessage("Erreur lors de l'acceptation.");
    }
  }

  if (!token) {
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader><CardTitle>Lien invalide</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Ce lien d&apos;invitation est invalide ou a expiré.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Mail className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold">Accepter l&apos;invitation</h1>
        <p className="text-sm text-muted-foreground">Vous avez été invité à consulter un chantier.</p>
      </div>

      {status === "ok" ? (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="flex flex-col items-center pt-6 text-center">
            <CheckCircle2 className="mb-2 h-10 w-10 text-green-600" />
            <p className="font-medium text-green-800">{message}</p>
          </CardContent>
        </Card>
      ) : status === "error" ? (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="flex flex-col items-center pt-6 text-center">
            <XCircle className="mb-2 h-10 w-10 text-red-600" />
            <p className="text-sm text-red-800">{message}</p>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader><CardTitle>Votre accès</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email invité</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" />
            <p className="text-xs text-muted-foreground">
              Connectez-vous avec le compte utilisant cet email. L&apos;invitation est liée à cet email.
            </p>
          </div>
          <Button className="w-full" onClick={handleAccept} disabled={status === "checking" || status === "ok"}>
            {status === "checking" ? "Vérification..." : "Accepter l'invitation"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ClientAcceptPage() {
  return (
    <Suspense fallback={<div className="text-center text-muted-foreground">Chargement...</div>}>
      <AcceptInner />
    </Suspense>
  );
}