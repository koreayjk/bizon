import { getSupabaseEnv } from "@/lib/env";

/** Public URL of a file in the public `product-images` bucket. */
export function productImageUrl(path: string) {
  const env = getSupabaseEnv();
  return env ? `${env.url}/storage/v1/object/public/product-images/${path}` : "";
}

/** Public URL of a company logo in the public `company-logos` bucket. */
export function companyLogoUrl(path: string) {
  const env = getSupabaseEnv();
  return env ? `${env.url}/storage/v1/object/public/company-logos/${path}` : "";
}
