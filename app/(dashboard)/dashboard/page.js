import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import { signOut } from "../../../actions/auth";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const userId = user?.id;

  if (!userId) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, full_name")
    .eq("id", userId)
    .maybeSingle();

  const role = profile?.role || "buyer";
  const displayName = profile?.full_name || userId;

  // Récupérer les statistiques réelles depuis Supabase
  const { count: approvedProductsCount } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("status", "approved");

  let pendingProductsCount = 0;
  if (role === "seller" || role === "architect") {
    const { count } = await supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("seller_id", userId)
      .eq("status", "pending");
    pendingProductsCount = count || 0;
  }

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <div>
          <h1 className="dashboard-title">Bienvenue, {displayName}</h1>
          <p className="dashboard-subtitle">Rôle : <span className="role-badge">{role === "architect" ? "Architecte" : role === "seller" ? "Vendeur" : "Client"}</span></p>
        </div>
        <form action={signOut} className="logout-form">
          <button type="submit" className="logout-button">Se déconnecter</button>
        </form>
      </header>

      <section className="stats-grid">
        <div className="stat-card">
          <h3>Produits approuvés</h3>
          <p className="stat-number">{approvedProductsCount || 0}</p>
          <p className="stat-label">Dans le catalogue</p>
        </div>
        <div className="stat-card">
          <h3>Mes annonces</h3>
          <p className="stat-number">{pendingProductsCount}</p>
          <p className="stat-label">En attente de validation</p>
        </div>
        <div className="stat-card">
          <h3>Messages</h3>
          <p className="stat-number">0</p>
          <p className="stat-label">Non lus</p>
        </div>
      </section>

      <section className="actions-grid">
        <Link href="/catalog" className="action-card">
          <div className="action-icon">📚</div>
          <h3>Catalogue public</h3>
          <p>Explorer les produits approuvés</p>
        </Link>

        {role === "seller" || role === "architect" ? (
          <Link href="/seller/products" className="action-card">
            <div className="action-icon">🏪</div>
            <h3>Espace vendeur</h3>
            <p>Gérer vos produits et annonces</p>
          </Link>
        ) : null}

        <Link href="/dashboard" className="action-card">
          <div className="action-icon">⚙️</div>
          <h3>Paramètres</h3>
          <p>Modifier votre profil</p>
        </Link>
      </section>
    </div>
  );
}
