"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import { Plus, TrendingUp, TrendingDown, Wallet } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Transaction = {
  id: string;
  type: string;
  amount: number;
  description: string | null;
  transaction_date: string;
  status: string;
  category_id: string | null;
};

export default function FinancesPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data } = await supabase
        .from("financial_transactions")
        .select("*")
        .order("transaction_date", { ascending: false });
      if (data) setTransactions(data as Transaction[]);
      setLoading(false);
    }
    load();
  }, []);

  const totalIncome = transactions
    .filter((t) => t.type === "recette" && t.status === "approuve")
    .reduce((sum, t) => sum + (t.amount || 0), 0);

  const totalExpense = transactions
    .filter((t) => t.type === "depense" && t.status === "approuve")
    .reduce((sum, t) => sum + (t.amount || 0), 0);

  const pendingCount = transactions.filter((t) => t.status === "soumis").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-primary-900">Finances</h1>
            <p className="text-sm text-muted-foreground">
              Budgets, recettes et dépenses
            </p>
          </div>
        </div>
        <Link href="/finances/new-expense">
          <Button variant="accent">
            <Plus className="h-4 w-4" />
            Nouvelle dépense
          </Button>
        </Link>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Recettes approuvées
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-green-600" />
              <span className="text-2xl font-bold">
                {totalIncome.toLocaleString("fr-FR")} FCFA
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Dépenses approuvées
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-red-600" />
              <span className="text-2xl font-bold">
                {totalExpense.toLocaleString("fr-FR")} FCFA
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Solde
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold">
              {(totalIncome - totalExpense).toLocaleString("fr-FR")} FCFA
            </span>
            {pendingCount > 0 && (
              <Badge variant="outline" className="ml-2">
                {pendingCount} en attente
              </Badge>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Transactions list */}
      <Card>
        <CardHeader>
          <CardTitle>Opérations récentes</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="animate-pulse text-muted-foreground" role="status">Chargement…</p>
          ) : transactions.length === 0 ? (
            <p className="text-muted-foreground">Aucune opération enregistrée.</p>
          ) : (
            <div className="space-y-2">
              {transactions.slice(0, 20).map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-md border p-3"
                >
                  <div>
                    <p className="font-medium">
                      {t.description || "Sans description"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(t.transaction_date).toLocaleDateString("fr-FR")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={
                        t.type === "recette" ? "text-green-600" : "text-red-600"
                      }
                    >
                      {t.type === "recette" ? "+" : "-"}
                      {t.amount.toLocaleString("fr-FR")} FCFA
                    </span>
                    <Badge
                      variant={
                        t.status === "approuve"
                          ? "default"
                          : t.status === "rejete"
                          ? "destructive"
                          : "outline"
                      }
                    >
                      {t.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}