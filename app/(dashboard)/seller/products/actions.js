"use server";

import { redirect } from "next/navigation";
import { createClient } from "../../../../lib/supabase/server";

export async function createProduct(formData) {
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const priceInput = formData.get("price");
  const currency = String(formData.get("currency") || "GNF").trim();
  const stockInput = formData.get("stock");
  const categoryIdInput = formData.get("category_id");
  const widthInput = formData.get("width");
  const heightInput = formData.get("height");
  const depthInput = formData.get("depth");

  if (!title) {
    redirect("/seller/products/new?error=Le+titre+du+produit+est+obligatoire");
  }

  const price = parseFloat(priceInput);
  if (isNaN(price) || price < 0) {
    redirect("/seller/products/new?error=Le+prix+doit+être+un+nombre+positif");
  }

  const stock = parseInt(stockInput, 10);
  if (isNaN(stock) || stock < 0) {
    redirect("/seller/products/new?error=Le+stock+doit+être+un+nombre+entier+positif");
  }

  const category_id = parseInt(categoryIdInput, 10);
  if (isNaN(category_id)) {
    redirect("/seller/products/new?error=Veuillez+sélectionner+une+catégorie");
  }

  // Parse dimensions
  const dimensions = {};
  if (widthInput) dimensions.width = parseFloat(widthInput) || 0;
  if (heightInput) dimensions.height = parseFloat(heightInput) || 0;
  if (depthInput) dimensions.depth = parseFloat(depthInput) || 0;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const userId = user?.id;

  if (!userId) {
    redirect("/login?next=/seller/products/new");
  }

  // Verify role
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (profileError || !profile) {
    redirect("/seller/products/new?error=Impossible+de+récupérer+votre+profil");
  }

  if (profile.role !== "seller" && profile.role !== "architect") {
    redirect("/seller/products/new?error=Seuls+les+vendeurs+ou+architectes+peuvent+créer+des+produits");
  }

  // Insert product
  const { error: insertError } = await supabase
    .from("products")
    .insert({
      seller_id: userId,
      category_id,
      title,
      description,
      price,
      currency,
      stock,
      dimensions,
      status: "pending", // Submit for validation
    });

  if (insertError) {
    redirect(`/seller/products/new?error=${encodeURIComponent("Erreur lors de la création : " + insertError.message)}`);
  }

  redirect("/seller/products?message=Produit+cr%C3%A9%C3%A9+avec+succ%C3%A8s+et+en+attente+de+validation");
}
