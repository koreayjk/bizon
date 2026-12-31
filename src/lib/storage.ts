import { getSupabaseEnv } from "@/lib/env";

/** Public URL of a file in the public `product-images` bucket. */
export function productImageUrl(path: string) {
  const env = getSupabaseEnv();
  return env ? `${env.url}/storage/v1/object/public/product-images/${path}` : "";
}
