import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";

// Routes accessibles sans connexion
const PUBLIC_ROUTES = ["/", "/login", "/signup", "/catalog"];

function getSupabaseCredentials() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error("Missing Supabase credentials in environment variables.");
  }
  return { url, key };
}

function isPublicPath(pathname) {
  if (PUBLIC_ROUTES.includes(pathname)) return true;
  if (pathname.startsWith("/auth")) return true;
  if (pathname.startsWith("/catalog")) return true;
  return false;
}

export async function middleware(request) {
  let response = NextResponse.next({ request });
  const { pathname } = request.nextUrl;
  const { url, key } = getSupabaseCredentials();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // getSession() lit le cookie localement sans appel réseau — beaucoup plus rapide
  const { data: { session } } = await supabase.auth.getSession();
  const isAuthenticated = Boolean(session?.user);

  // Non connecté + route privée → login
  if (!isAuthenticated && !isPublicPath(pathname)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Connecté + tente login/signup → dashboard
  if (isAuthenticated && (pathname === "/login" || pathname === "/signup")) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
