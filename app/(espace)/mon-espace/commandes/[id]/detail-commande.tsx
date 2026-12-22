"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { formaterDate, formaterEuros, type DetailCommande } from "@/lib/commandes";

type Etat =
  | { type: "chargement" }
  | { type: "introuvable" }
  | { type: "erreur" }
  | { type: "succes"; detail: DetailCommande };

const LIEN_MES_COMMANDES = "/mon-espace?onglet=commandes";

export function DetailDeCommande({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [etat, setEtat] = useState<Etat>({ type: "chargement" });

  const charger = useCallback(async () => {
    setEtat({ type: "chargement" });
    try {
      const reponse = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, { cache: "no-store" });
      if (reponse.status === 401) {
        router.replace("/connexion?raison=session-expiree");
        return;
      }
      // Tiers ou inexistante : la même 404, donc le même écran (RULE-3).
      if (reponse.status === 404) {
        setEtat({ type: "introuvable" });
        return;
      }
      if (!reponse.ok) throw new Error();
      setEtat({ type: "succes", detail: (await reponse.json()) as DetailCommande });
    } catch {
      setEtat({ type: "erreur" });
    }
  }, [orderId, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void charger();
  }, [charger]);

  if (etat.type === "chargement") {
    return (
      <div className="flex flex-col gap-4" aria-hidden="true">
        <div className="h-8 w-48 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
        <div className="h-5 w-64 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
        {[0, 1].map((i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
        ))}
      </div>
    );
  }

  if (etat.type === "introuvable") {
    return (
      <div className="flex flex-col gap-3">
        <p>Commande inaccessible ou introuvable.</p>
        <Link href={LIEN_MES_COMMANDES} className="text-primary underline-offset-4 hover:underline">
          Mes commandes
        </Link>
      </div>
    );
  }

  if (etat.type === "erreur") {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-destructive">
          <span>Impossible d&apos;afficher cette commande pour le moment.</span>
          <Button variant="outline" className="h-11" onClick={() => void charger()}>
            Réessayer
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const { order, items, products } = etat.detail;
  const nomProduit = (id: string) => products.find((p) => p.product_id === id)?.name ?? id;

  return (
    <div className="flex flex-col gap-6">
      <Link href={LIEN_MES_COMMANDES} className="text-sm text-primary underline-offset-4 hover:underline">
        ← Mes commandes
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-lg font-semibold tracking-wide">{order.order_id}</h1>
        <StatusBadge statut={order.status} />
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Commandée le</dt>
        <dd>{formaterDate(order.ordered_at)}</dd>
        <dt className="text-muted-foreground">Livraison</dt>
        <dd>{order.delivered_at ? `Livrée le ${formaterDate(order.delivered_at)}` : "Non livrée"}</dd>
      </dl>

      <section className="flex flex-col gap-2" aria-labelledby="titre-articles">
        <h2 id="titre-articles" className="font-semibold">
          Articles
        </h2>
        <ul className="flex flex-col divide-y rounded-lg border">
          {items.map((item) => (
            <li key={item.item_id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <span className="font-medium">{nomProduit(item.product_id)}</span>
              <span className="text-sm text-muted-foreground">
                Quantité {item.quantity} · {formaterEuros(item.unit_price_eur)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-sm">
        <span className="text-muted-foreground">Frais de livraison facturés : </span>
        {formaterEuros(order.shipping_eur)}
      </p>
    </div>
  );
}
