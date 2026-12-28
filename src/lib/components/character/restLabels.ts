import type { RestKind } from '../../domain/derived/rest';

export const REST_LABEL: Record<RestKind, string> = { 'short-rest': 'Kurze Rast', 'long-rest': 'Lange Rast' };

export const REST_ICON: Record<RestKind, string> = {
  'short-rest': '/branding/rest/short-rest.webp',
  'long-rest': '/branding/rest/long-rest.webp',
};
