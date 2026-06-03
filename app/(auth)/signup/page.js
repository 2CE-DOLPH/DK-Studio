import Link from "next/link";
import { signup } from "../login/actions";

export default async function SignupPage({ searchParams }) {
  const params = await searchParams;
  const error = params?.error;

  return (
    <div className="auth-root">

      {/* ── Panneau gauche ── */}
      <div className="auth-left">
        <div className="auth-left-logo">DK<span>.</span>Studio</div>

        <div className="auth-left-content">
          <p className="auth-eyebrow">Marketplace & bibliothèque 3D</p>
          <h1 className="auth-headline">
            Rejoignez la<br />
            communauté du<br />
            <em>design d&apos;exception</em>
          </h1>
          <p className="auth-desc">
            Créez votre compte en quelques secondes pour accéder au catalogue public, télécharger des modèles 3D exclusifs ou commencer à vendre vos créations.
          </p>
        </div>

        <div className="auth-stats">
          <div>
            <div className="auth-stat-num">4K+</div>
            <div className="auth-stat-label">Produits</div>
          </div>
          <div>
            <div className="auth-stat-num">800+</div>
            <div className="auth-stat-label">Assets 3D</div>
          </div>
          <div>
            <div className="auth-stat-num">120+</div>
            <div className="auth-stat-label">Marques</div>
          </div>
        </div>
      </div>

      {/* ── Panneau droit ── */}
      <div className="auth-right">
        <div className="auth-form-wrap">

          <p className="auth-form-tag">Inscription</p>
          <h2 className="auth-form-title">Créer un compte</h2>

          {error && (
            <div className="auth-error">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
                <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5"/>
                <path d="M8 5v3.5M8 11h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
              {error}
            </div>
          )}

          <form action={signup} style={{ maxWidth: "100%", gap: 0 }}>
            
            <div className="auth-field">
              <label htmlFor="full_name">Nom complet</label>
              <input
                id="full_name"
                name="full_name"
                type="text"
                placeholder="Jean Dupont"
                required
                autoComplete="name"
              />
            </div>

            <div className="auth-field">
              <label htmlFor="email">Adresse email</label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="vous@exemple.com"
                required
                autoComplete="email"
              />
            </div>

            <div className="auth-field">
              <label htmlFor="password">Mot de passe</label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="••••••••"
                required
                minLength={6}
                autoComplete="new-password"
              />
              <p className="password-hint">6 caractères minimum</p>
            </div>

            <div className="auth-field" style={{ marginBottom: "2rem" }}>
              <label style={{ marginBottom: "0.75rem" }}>Votre profil</label>
              <div className="role-grid" style={{ gridTemplateColumns: "1fr" }}>
                <label className="role-option" style={{ marginBottom: "0.5rem" }}>
                  <input type="radio" name="role" value="buyer" defaultChecked />
                  <div className="role-tile">
                    <span className="role-tile-name">Acheteur / Client</span>
                    <span className="role-tile-desc">Télécharger des modèles 3D et acheter du mobilier</span>
                  </div>
                </label>
                
                <label className="role-option" style={{ marginBottom: "0.5rem" }}>
                  <input type="radio" name="role" value="seller" />
                  <div className="role-tile">
                    <span className="role-tile-name">Vendeur / Fabricant</span>
                    <span className="role-tile-desc">Gérer une boutique et vendre vos produits design</span>
                  </div>
                </label>

                <label className="role-option">
                  <input type="radio" name="role" value="architect" />
                  <div className="role-tile">
                    <span className="role-tile-name">Architecte d&apos;intérieur</span>
                    <span className="role-tile-desc">Accéder aux assets 3D professionnels</span>
                  </div>
                </label>
              </div>
            </div>

            <button type="submit" className="btn-primary">
              Créer mon compte
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M2 7h10M8 3l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </form>

          <div className="auth-divider">ou</div>

          <p className="auth-switch">
            Déjà un compte ?{" "}
            <Link href="/login">Se connecter</Link>
          </p>
        </div>
      </div>

    </div>
  );
}
