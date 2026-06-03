import Link from "next/link";
import { createClient } from "../../../../../lib/supabase/server";
import { createProduct } from "../actions";

export default async function NewProductPage({ searchParams }) {
  const params = await searchParams;
  const error = params?.error;

  const supabase = await createClient();
  
  // Fetch actual categories from database
  const { data: categoriesData } = await supabase
    .from("categories")
    .select("id, name_fr")
    .order("name_fr");

  const fallbackCategories = [
    { id: 1, name_fr: "Mobilier" },
    { id: 2, name_fr: "Luminaire" },
    { id: 3, name_fr: "Décoration" },
    { id: 4, name_fr: "Bibliothèque 3D" },
  ];

  const categories = categoriesData && categoriesData.length > 0 ? categoriesData : fallbackCategories;

  return (
    <div className="seller-container" style={{ maxWidth: "800px" }}>
      <header className="seller-header" style={{ alignItems: "center", marginBottom: "2rem" }}>
        <div>
          <h1 className="seller-title" style={{ fontSize: "2rem" }}>Nouveau produit</h1>
          <p className="seller-subtitle">Publier un produit ou un modèle 3D sur le catalogue</p>
        </div>
        <Link href="/seller/products" className="back-link" style={{ marginTop: 0 }}>← Retour</Link>
      </header>

      {error && (
        <div className="auth-error" style={{ marginBottom: "2rem" }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
            <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M8 5v3.5M8 11h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          {error}
        </div>
      )}

      <form action={createProduct} style={{ maxWidth: "100%", gap: "1.5rem" }}>
        <div className="auth-field">
          <label htmlFor="title">Titre du produit</label>
          <input
            id="title"
            name="title"
            type="text"
            placeholder="Ex: Canapé en velours côtelé"
            required
            style={{ width: "100%" }}
          />
        </div>

        <div className="auth-field">
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            name="description"
            placeholder="Décrivez les matériaux, le design, l'état..."
            rows={5}
            style={{
              width: "100%",
              padding: "0.85rem 1rem",
              background: "white",
              border: "1.5px solid var(--border-strong)",
              borderRadius: "var(--radius)",
              fontFamily: "var(--font-body)",
              fontSize: "0.9375rem",
              color: "var(--ink)",
              outline: "none",
              resize: "vertical"
            }}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>
          <div className="auth-field">
            <label htmlFor="price">Prix</label>
            <input
              id="price"
              name="price"
              type="number"
              step="0.01"
              placeholder="0.00"
              required
              min="0"
              style={{ width: "100%" }}
            />
          </div>

          <div className="auth-field">
            <label htmlFor="currency">Devise</label>
            <select
              id="currency"
              name="currency"
              defaultValue="GNF"
              style={{
                width: "100%",
                padding: "0.85rem 1rem",
                background: "white",
                border: "1.5px solid var(--border-strong)",
                borderRadius: "var(--radius)",
                fontFamily: "var(--font-body)",
                fontSize: "0.9375rem",
                color: "var(--ink)",
                outline: "none",
                appearance: "none",
                cursor: "pointer"
              }}
            >
              <option value="GNF">GNF (Franc Guinéen)</option>
              <option value="EUR">EUR (€)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>
          <div className="auth-field">
            <label htmlFor="stock">Stock disponible</label>
            <input
              id="stock"
              name="stock"
              type="number"
              placeholder="1"
              required
              min="0"
              style={{ width: "100%" }}
            />
          </div>

          <div className="auth-field">
            <label htmlFor="category_id">Catégorie</label>
            <select
              id="category_id"
              name="category_id"
              required
              style={{
                width: "100%",
                padding: "0.85rem 1rem",
                background: "white",
                border: "1.5px solid var(--border-strong)",
                borderRadius: "var(--radius)",
                fontFamily: "var(--font-body)",
                fontSize: "0.9375rem",
                color: "var(--ink)",
                outline: "none",
                cursor: "pointer"
              }}
            >
              <option value="">Sélectionnez une catégorie...</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name_fr}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ borderTop: "1px solid var(--border)", paddingTop: "1.5rem" }}>
          <h3 style={{ fontFamily: "var(--font-display)", fontSize: "1.2rem", marginBottom: "1rem", color: "var(--ink)" }}>
            Dimensions (Optionnel)
          </h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem" }}>
            <div className="auth-field">
              <label htmlFor="width">Largeur (cm)</label>
              <input
                id="width"
                name="width"
                type="number"
                step="0.1"
                placeholder="Largeur"
                min="0"
                style={{ width: "100%" }}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="height">Hauteur (cm)</label>
              <input
                id="height"
                name="height"
                type="number"
                step="0.1"
                placeholder="Hauteur"
                min="0"
                style={{ width: "100%" }}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="depth">Profondeur (cm)</label>
              <input
                id="depth"
                name="depth"
                type="number"
                step="0.1"
                placeholder="Profondeur"
                min="0"
                style={{ width: "100%" }}
              />
            </div>
          </div>
        </div>

        <button type="submit" className="btn-primary" style={{ marginTop: "1.5rem", width: "100%" }}>
          Soumettre le produit pour validation
        </button>
      </form>
    </div>
  );
}
