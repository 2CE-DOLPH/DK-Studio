import Link from "next/link";
import { login } from "./actions";

export default async function LoginPage({ searchParams }) {
  const params = await searchParams;
  const error = params?.error;
  const message = params?.message;
  const next = params?.next || "/dashboard";

  return (
    <div className="auth-root">

      {/* ── Panneau gauche ── */}
      <div className="auth-left">
        <div className="auth-left-logo">DK<span>.</span>Studio</div>

        <div className="auth-left-content">
          <p className="auth-eyebrow">Marketplace & bibliothèque 3D</p>
          <h1 className="auth-headline">
            L&apos;espace de<br />
            référence du<br />
            <em>design intérieur</em>
          </h1>
          <p className="auth-desc">
            Mobilier, matériaux et assets 3D pour architectes
            et designers. Commandez, téléchargez, intégrez.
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

          <p className="auth-form-tag">Espace client</p>
          <h2 className="auth-form-title">Connexion</h2>

          {error && (
            <div className="auth-error">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
                <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5"/>
                <path d="M8 5v3.5M8 11h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
              {error}
            </div>
          )}

          {message && (
            <div className="auth-success-msg">{message}</div>
          )}

          <form action={login} style={{ maxWidth: "100%", gap: 0 }}>
            <input type="hidden" name="next" value={next} />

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
                autoComplete="current-password"
              />
            </div>

            <Link href="/forgot-password" className="forgot-link">
              Mot de passe oublié ?
            </Link>

            <button type="submit" className="btn-primary">
              Se connecter
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M2 7h10M8 3l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </form>

          <div className="auth-divider">ou</div>

          <p className="auth-switch">
            Pas encore de compte ?{" "}
            <Link href="/signup">Créer un compte</Link>
          </p>
        </div>
      </div>

    </div>
  );
}
