"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseCredentials } from "./keys";

let browserClient;

export function createClient() {
  if (!browserClient) {
    const { url, key } = getSupabaseCredentials();
    browserClient = createBrowserClient(url, key);
  }

  return browserClient;
}
