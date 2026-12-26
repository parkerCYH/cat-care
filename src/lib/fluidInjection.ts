import { getMessages } from "@/i18n/language";
import {
  PostApiV1CatCareCatsCatIdFluidInjectionsBodySite,
  PostApiV1CatCareCatsCatIdFluidInjectionsBodyFluidType,
} from "@/api/generated/model";
import type {
  GetApiV1CatCareCatsCatIdFluidInjections200ItemSite,
  GetApiV1CatCareCatsCatIdFluidInjections200ItemFluidType,
} from "@/api/generated/model";

export const SITE_OPTIONS = Object.values(
  PostApiV1CatCareCatsCatIdFluidInjectionsBodySite,
) as PostApiV1CatCareCatsCatIdFluidInjectionsBodySite[];

export const FLUID_TYPE_OPTIONS = Object.values(
  PostApiV1CatCareCatsCatIdFluidInjectionsBodyFluidType,
) as PostApiV1CatCareCatsCatIdFluidInjectionsBodyFluidType[];

export function formatSite(
  site: GetApiV1CatCareCatsCatIdFluidInjections200ItemSite,
  siteOther?: string | null,
): string {
  const labels = getMessages().fluid.sites;
  if (site === "other") return siteOther || labels.other;
  return labels[site] ?? site;
}

export function formatFluidType(
  fluidType: GetApiV1CatCareCatsCatIdFluidInjections200ItemFluidType,
  fluidTypeOther?: string | null,
): string {
  const labels = getMessages().fluid.fluidTypes;
  if (fluidType === "other") return fluidTypeOther || labels.other;
  return labels[fluidType] ?? fluidType;
}

export function formatVolume(volumeMl: number): string {
  return `${volumeMl} ml`;
}
