"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-primary-900">Rapports et exports</h1>
        <p className="text-sm text-muted-foreground">
          Générez des rapports PDF et Excel
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[
          { title: "Rapport chantier", desc: "Identité, client, dates, statut, avancement" },
          { title: "Rapport financier", desc: "Budget, dépenses par catégorie, recettes, solde" },
          { title: "Rapport de stock", desc: "Matériaux, entrées, sorties, stock disponible" },
          { title: "Rapport personnel", desc: "Ouvriers, présences, rémunérations" },
          { title: "Rapport d'avancement", desc: "Tâches, statuts, échéances, retards" },
          { title: "Journal des opérations", desc: "Date, utilisateur, action, objet, motif" },
        ].map((report) => (
          <Card key={report.title}>
            <CardHeader>
              <CardTitle className="text-lg">{report.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-muted-foreground">{report.desc}</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4" />
                  PDF
                </Button>
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4" />
                  Excel
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}