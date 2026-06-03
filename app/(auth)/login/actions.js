"use server";

import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

export async function login(formData) {
  const email    = String(formData.get("email")    || "").trim();
  const password = String(formData.get("password") || "").trim();
  const next     = String(formData.get("next")     || "/dashboard");

  if (!email || !password) {
    redirect("/login?error=Email+et+mot+de+passe+obligatoires");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    const msg = error.message === "Invalid login credentials"
      ? "Email ou mot de passe incorrect."
      : error.message;
    redirect(`/login?error=${encodeURIComponent(msg)}`);
  }

  redirect(next.startsWith("/") ? next : "/dashboard");
}

export async function signup(formData) {
  const fullName = String(formData.get("full_name") || "").trim();
  const email    = String(formData.get("email")     || "").trim();
  const password = String(formData.get("password")  || "").trim();
  const role     = String(formData.get("role")      || "buyer");

  if (!email || !password) {
    redirect("/signup?error=Email+et+mot+de+passe+obligatoires");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, role },
    },
  });

  if (error) {
    const msg = error.message === "User already registered"
      ? "Un compte existe déjà avec cet email."
      : error.message;
    redirect(`/signup?error=${encodeURIComponent(msg)}`);
  }

  redirect("/login?message=Compte+cr%C3%A9%C3%A9+%E2%80%94+v%C3%A9rifie+ton+email+puis+connecte-toi");
}