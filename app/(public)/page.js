import Link from "next/link";

export default function HomePage() {
  return (
    <div className="home-container">
      
      {/* ── Section Héro Éditoriale & Asymétrique ── */}
      <header className="home-hero">
        <div className="hero-grid-split">
          
          {/* Panneau gauche : Texte & CTA */}
          <div className="hero-text-pane">
            <span className="hero-tag">Bibliothèque 3D & Mobilier d&apos;Élite</span>
            <h1 className="hero-title-main">
              L&apos;art de l&apos;espace<br />
              rencontre le <em>rendu 3D</em>
            </h1>
            <p className="hero-subtitle-main">
              DK.Studio est la plateforme de référence pour les architectes d&apos;intérieur et éditeurs de design. 
              Téléchargez des modèles 3D certifiés à l&apos;échelle ou acquérez des pièces physiques d&apos;exception.
            </p>
            <div className="hero-cta-group">
              <Link href="/catalog" className="btn-primary" style={{ width: "auto" }}>
                Explorer le catalogue
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ marginLeft: 4 }}>
                  <path d="M2 7h10M8 3l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </Link>
              <Link href="/signup" className="btn-glass">
                Rejoindre le Studio
              </Link>
            </div>
          </div>

          {/* Panneau droit : Illustration 3D interactive en CSS */}
          <div className="hero-visual-pane">
            <div className="visual-grid-3d">
              {/* Repère tridimensionnel (Axes X, Y, Z) */}
              <div className="visual-axis-indicator">
                <div className="visual-axis-line visual-axis-x">
                  <span /> X-AXIS
                </div>
                <div className="visual-axis-line visual-axis-y">
                  <span /> Y-AXIS
                </div>
                <div className="visual-axis-line visual-axis-z">
                  <span /> Z-AXIS
                </div>
              </div>

              {/* Carte flottante simulant un rendu 3D en cours */}
              <div className="visual-card-furniture">
                <div className="visual-card-header">
                  <div className="visual-card-dot">
                    <span />
                    <span />
                    <span />
                  </div>
                  <span className="visual-card-tag">3D RENDER READY</span>
                </div>
                
                <div className="visual-card-body">
                  <span className="visual-card-chair-icon">🪑</span>
                  <span className="visual-dimensions">W: 85cm • H: 75cm • D: 80cm</span>
                </div>

                <div className="visual-card-footer">
                  <span className="visual-card-name">Wassily Chair</span>
                  <span className="visual-card-format">FBX • BLEND • OBJ</span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </header>

      {/* ── Section Bandeau Statistiques Réelles ── */}
      <section className="stats-strip-wrapper">
        <div className="stats-strip">
          <div className="stats-item">
            <div className="stats-num">1,200+</div>
            <div className="stats-lbl">Modèles 3D Certifiés</div>
          </div>
          <div className="stats-item">
            <div className="stats-num">99.8%</div>
            <div className="stats-lbl">Taux de fidélité CAO/BIM</div>
          </div>
          <div className="stats-item">
            <div className="stats-num">GNF 45M+</div>
            <div className="stats-lbl">Volume d&apos;achats pros</div>
          </div>
        </div>
      </section>

      {/* ── Section Collections de Prestige (Showcase de mobilier) ── */}
      <section className="prestige-collections">
        <div className="section-header">
          <span className="hero-tag" style={{ justifyContent: "center", marginBottom: "0.75rem" }}>Pièces d&apos;exception</span>
          <h2 className="section-title">Notre sélection éditoriale</h2>
          <p className="section-description">
            Découvrez une sélection rigoureuse de mobilier design culte et d&apos;assets 3D optimisés pour vos moteurs de rendu.
          </p>
        </div>

        <div className="prestige-grid">
          
          {/* Carte 1 */}
          <article className="prestige-card">
            <div className="prestige-img-wrapper">
              <span className="prestige-furniture-icon">🪑</span>
              <div className="prestige-card-tags">
                <span className="prestige-tag-pill">Classique</span>
                <span className="prestige-tag-pill">FBX • BLEND</span>
              </div>
            </div>
            <div className="prestige-card-body">
              <div>
                <h3 className="prestige-card-title">Fauteuil Wassily</h3>
                <p className="prestige-card-desc">
                  L&apos;icône intemporelle de Marcel Breuer. Structure en acier tubulaire chromé et cuir épais noir, modélisée avec une précision absolue.
                </p>
              </div>
              <div className="prestige-card-footer">
                <span className="prestige-card-price">4,500,000<span>GNF</span></span>
                <Link href="/catalog" className="prestige-card-link">
                  Voir <span>→</span>
                </Link>
              </div>
            </div>
          </article>

          {/* Carte 2 */}
          <article className="prestige-card">
            <div className="prestige-img-wrapper">
              <span className="prestige-furniture-icon">🛋️</span>
              <div className="prestige-card-tags">
                <span className="prestige-tag-pill">Premium</span>
                <span className="prestige-tag-pill">FBX • OBJ</span>
              </div>
            </div>
            <div className="prestige-card-body">
              <div>
                <h3 className="prestige-card-title">Canapé Togo</h3>
                <p className="prestige-card-desc">
                  Le confort absolu dessiné par Michel Ducaroy. Modélisation organique respectant les plis mythiques du tissu en velours côtelé.
                </p>
              </div>
              <div className="prestige-card-footer">
                <span className="prestige-card-price">7,800,000<span>GNF</span></span>
                <Link href="/catalog" className="prestige-card-link">
                  Voir <span>→</span>
                </Link>
              </div>
            </div>
          </article>

          {/* Carte 3 */}
          <article className="prestige-card">
            <div className="prestige-img-wrapper">
              <span className="prestige-furniture-icon">🏮</span>
              <div className="prestige-card-tags">
                <span className="prestige-tag-pill">Luminaire</span>
                <span className="prestige-tag-pill">BLEND • GLTF</span>
              </div>
            </div>
            <div className="prestige-card-body">
              <div>
                <h3 className="prestige-card-title">Lampe Akari 1A</h3>
                <p className="prestige-card-desc">
                  La sculpture lumineuse en papier Washi d&apos;Isamu Noguchi. Livrée avec configurations lumineuses pré-calibrées pour Cycles et Eevee.
                </p>
              </div>
              <div className="prestige-card-footer">
                <span className="prestige-card-price">1,200,000<span>GNF</span></span>
                <Link href="/catalog" className="prestige-card-link">
                  Voir <span>→</span>
                </Link>
              </div>
            </div>
          </article>

        </div>
      </section>

      {/* ── Section Espaces Dédiés / Rôles ── */}
      <section className="home-section" style={{ background: "white", borderRadius: "var(--radius-lg)", border: "1.5px solid var(--border)", padding: "5rem 2rem", marginBottom: "6rem" }}>
        <div className="section-header">
          <span className="hero-tag" style={{ justifyContent: "center", marginBottom: "0.75rem" }}>Professionnels</span>
          <h2 className="section-title" style={{ fontSize: "2.2rem" }}>Conçu pour l&apos;écosystème du design</h2>
          <p className="section-description">
            Trois profils sur mesure pour connecter créateurs de mobilier d&apos;exception, architectes d&apos;intérieur et passionnés de design.
          </p>
        </div>

        <div className="home-grid">
          
          <Link href="/catalog" className="home-card">
            <div className="home-card-icon">🛍️</div>
            <h3 className="home-card-title">Acheteur & Passionné</h3>
            <p className="home-card-description">
              Explorez le catalogue public, accédez aux descriptifs détaillés et commandez en toute confiance des pièces authentiques vérifiées par notre équipe.
            </p>
            <span className="home-card-link">Accéder au catalogue →</span>
          </Link>

          <Link href="/seller/products" className="home-card">
            <div className="home-card-icon">🏪</div>
            <h3 className="home-card-title">Vendeur & Fabricant</h3>
            <p className="home-card-description">
              Bénéficiez d&apos;une vitrine d&apos;exception, proposez vos annonces physiques et vos fichiers 3D associés directement aux architectes prescripteurs.
            </p>
            <span className="home-card-link">Gérer ma boutique →</span>
          </Link>

          <Link href="/signup" className="home-card" style={{ borderColor: "var(--gold)" }}>
            <div className="home-card-icon">📐</div>
            <h3 className="home-card-title">Architecte d&apos;Intérieur</h3>
            <p className="home-card-description">
              Créez un compte pour débloquer le téléchargement instantané des assets 3D professionnels au format FBX et BLEND pour vos projets d&apos;aménagement.
            </p>
            <span className="home-card-link" style={{ color: "var(--gold-dark)", fontWeight: "700" }}>Créer un compte pro →</span>
          </Link>

        </div>
      </section>

      {/* ── Section Témoignages Éditoriaux ── */}
      <section className="testimonials-section">
        <div className="section-header">
          <span className="hero-tag" style={{ justifyContent: "center", marginBottom: "0.75rem" }}>Avis Clients</span>
          <h2 className="section-title">La voix des experts</h2>
          <p className="section-description">
            Les plus grands studios d&apos;architecture d&apos;intérieur intègrent nos modèles au quotidien dans leurs modélisations de projets d&apos;élite.
          </p>
        </div>

        <div className="testimonials-grid">
          
          <div className="testimonial-card">
            <div className="testimonial-stars">★★★★★</div>
            <p className="testimonial-quote">
              &ldquo;DK.Studio est devenu notre réflexe quotidien. La précision des modèles et le respect des textures PBR nous font gagner un temps précieux lors de la présentation de nos plans de rendu aux clients.&rdquo;
            </p>
            <div className="testimonial-author">
              <span className="testimonial-author-name">Studio A+D</span>
              <span className="testimonial-author-title">Architectes d&apos;intérieur • Paris</span>
            </div>
          </div>

          <div className="testimonial-card">
            <div className="testimonial-stars">★★★★★</div>
            <p className="testimonial-quote">
              &ldquo;Exposer mon mobilier physique tout en proposant les modèles 3D certifiés a littéralement multiplié mes ventes auprès des architectes prescripteurs en Europe et en Afrique.&rdquo;
            </p>
            <div className="testimonial-author">
              <span className="testimonial-author-name">L&apos;Atelier Bois</span>
              <span className="testimonial-author-title">Éditeur & Fabricant de mobilier</span>
            </div>
          </div>

          <div className="testimonial-card">
            <div className="testimonial-stars">★★★★★</div>
            <p className="testimonial-quote">
              &ldquo;Une bibliothèque 3D d&apos;une propreté exemplaire. Zéro polygone superflu, des dépliages UV impeccables et des formats variés parfaitement compatibles avec Blender et 3ds Max.&rdquo;
            </p>
            <div className="testimonial-author">
              <span className="testimonial-author-name">Rendus & Co</span>
              <span className="testimonial-author-title">Studio de Visualisation 3D</span>
            </div>
          </div>

        </div>
      </section>

      {/* ── Section de Clôture (CTA radial doré) ── */}
      <section className="cta-glowing-gold">
        <div className="cta-content">
          <h2 className="cta-title">Façonnez l&apos;avenir de l&apos;espace</h2>
          <p className="cta-desc">
            Rejoignez le cercle restreint des architectes, designers et fabricants qui redéfinissent l&apos;intérieur haut de gamme. Recevez nos alertes de nouvelles collections exclusives.
          </p>
          <form className="cta-form">
            <input 
              type="email" 
              placeholder="votre.email@bureau.com" 
              required 
              className="cta-input"
            />
            <button type="submit" className="cta-btn">
              S&apos;inscrire
            </button>
          </form>
        </div>
      </section>

    </div>
  );
}
