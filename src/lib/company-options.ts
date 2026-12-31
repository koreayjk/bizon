/** Closed vocabularies for company tags. Must match public.company_tag_kind() in the database. */
export const ROLE_TAGS = [
  "manufacturer",
  "wholesaler",
  "distributor",
  "importer",
  "exporter",
  "retailer",
  "agent",
] as const;
export const SHIPPING_TAGS = ["ship_regional", "ship_national", "ship_international"] as const;
export const FACILITY_TAGS = ["warehouse", "cold_storage", "own_factory"] as const;
export const TERMS_TAGS = [
  "sample_available",
  "incoterm_exw",
  "incoterm_fob",
  "incoterm_cif",
  "incoterm_ddp",
] as const;

export const ALL_TAGS: readonly string[] = [
  ...ROLE_TAGS,
  ...SHIPPING_TAGS,
  ...FACILITY_TAGS,
  ...TERMS_TAGS,
];

export const SIZE_TIERS = ["scout", "ranger", "captain", "titan"] as const;
export type SizeTier = (typeof SIZE_TIERS)[number];

/** Translation key under `options.*` for a tag, e.g. "manufacturer" -> "role.manufacturer". */
export function tagOptionKey(tag: string) {
  if ((ROLE_TAGS as readonly string[]).includes(tag)) return `role.${tag}`;
  if ((SHIPPING_TAGS as readonly string[]).includes(tag)) return `shipping.${tag}`;
  if ((FACILITY_TAGS as readonly string[]).includes(tag)) return `facility.${tag}`;
  return `terms.${tag}`;
}
