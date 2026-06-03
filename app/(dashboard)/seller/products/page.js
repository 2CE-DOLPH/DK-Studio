import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../../lib/supabase/server";
import ErrorMessage from '../../../../components/ui/ErrorMessage';

export default async function SellerProductsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const userId = user?.id;

  if (!userId) {
    redirect("/login?next=/seller/products");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  const { data: products, error } = await supabase
    .from("products")
    .select("id,title,price,currency,stock,status,updated_at")
    .eq("seller_id", userId)
    .order("updated_at", { ascending: false })
    .limit(50);

  const role = profile?.role || "buyer";

  return (
    <div className="seller-container">
      <header className="seller-header" style={{ alignItems: "center" }}>
        <div>
          <h1 className="seller-title">Espace vendeur</h1>
          <p className="seller-subtitle">Rôle : <span className="role-badge">{role === "architect" ? "Architecte" : role === "seller" ? "Vendeur" : "Client"}</span></p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "1.5rem" }}>
          <Link href="/seller/products/new" className="btn-primary" style={{ padding: "0.6rem 1.25rem", fontSize: "0.75rem", width: "auto" }}>
            + Créer un produit
          </Link>
          <Link href="/dashboard" className="back-link" style={{ marginTop: 0 }}>← Retour</Link>
        </div>
      </header>

      <ErrorMessage message={error?.message} />

      {!products?.length ? (
        <div className="seller-empty">
          <div className="seller-empty-icon">📦</div>
          <h2 className="seller-empty-title">Aucun produit</h2>
          <p className="seller-empty-text">
            Commencez par créer votre premier produit pour apparaître dans le catalogue.
          </p>
          <Link href="/seller/products/new" className="btn-primary" style={{ display: "inline-block", maxWidth: "200px" }}>
            Créer un produit
          </Link>
        </div>
      ) : (
        <>
          <div className="seller-stats">
            <div className="seller-stat">
              <span className="seller-stat-number">{products.length}</span>
              <span className="seller-stat-label">Produits total</span>
            </div>
            <div className="seller-stat">
              <span className="seller-stat-number">{products.filter(p => p.status === "approved").length}</span>
              <span className="seller-stat-label">Approuvés</span>
            </div>
            <div className="seller-stat">
              <span className="seller-stat-number">{products.filter(p => p.status === "pending").length}</span>
              <span className="seller-stat-label">En attente</span>
            </div>
          </div>

          <section className="seller-grid">
            {products.map((product) => (
              <article key={product.id} className="seller-card">
                <div className="seller-card-header">
                  <h3 className="seller-card-title">{product.title}</h3>
                  <span className={`status-badge status-${product.status}`}>
                    {product.status === "approved" ? "Approuvé" : product.status === "pending" ? "En attente" : product.status}
                  </span>
                </div>
                <div className="seller-card-body">
                  <div className="seller-card-price">
                    <span className="price-amount">{product.price}</span>
                    <span className="price-currency">{product.currency}</span>
                  </div>
                  <div className="seller-card-meta">
                    <span>Stock: {product.stock}</span>
                    <span>Mis à jour: {new Date(product.updated_at).toLocaleDateString('fr-FR')}</span>
                  </div>
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
