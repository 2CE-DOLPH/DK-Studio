import { createClient } from "../../../lib/supabase/server";
import ErrorMessage from '../../../components/ui/ErrorMessage';

export default async function CatalogPage() {
  const supabase = await createClient();
  const { data: products, error } = await supabase
    .from("products")
    .select("id,title,description,price,currency,stock,status,created_at")
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(24);

  return (
    <div className="catalog-container">
      <header className="catalog-header">
        <div>
          <h1 className="catalog-title">Catalogue</h1>
          <p className="catalog-subtitle">Collection curée de mobilier design</p>
        </div>
        <div className="catalog-meta">
          <span className="catalog-count">{products?.length || 0} produits</span>
        </div>
      </header>

      <ErrorMessage message={error?.message} />

      {!products?.length ? (
        <div className="catalog-empty">
          <p className="catalog-empty-text">Aucun produit approuvé pour le moment.</p>
        </div>
      ) : (
        <section className="catalog-grid">
          {products.map((product) => (
            <article key={product.id} className="product-card">
              <div className="product-image-placeholder">
                <span className="product-icon">🪑</span>
              </div>
              <div className="product-content">
                <h3 className="product-title">{product.title}</h3>
                <p className="product-description">
                  {product.description || "Sans description"}
                </p>
                <div className="product-footer">
                  <span className="product-price">
                    {product.price} {product.currency}
                  </span>
                  <span className="product-stock">
                    Stock: {product.stock}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
