import type { RegionId } from '../config/net';

/** América do Sul pelo nome do fuso. O resto de `America/` joga na América do Norte. */
const SOUTH = new Set(
  ('Araguaina Argentina Asuncion Bahia Belem Boa_Vista Bogota Buenos_Aires Campo_Grande Caracas Catamarca Cayenne Cordoba Coyhaique Cuiaba Eirunepe Fortaleza ' +
    'Guayaquil Guyana Jujuy La_Paz Lima Maceio Manaus Mendoza Montevideo Noronha Paramaribo Porto_Acre Porto_Velho Punta_Arenas Recife Rio_Branco Rosario Santarem Santiago Sao_Paulo').split(' '),
);
/** Oriente Médio e vizinhos: chegam mais depressa à Europa do que ao leste da Ásia. */
const NEAR_EUROPE = new Set(
  'Aden Amman Baghdad Bahrain Baku Beirut Damascus Dubai Famagusta Gaza Hebron Istanbul Jerusalem Kuwait Muscat Nicosia Qatar Riyadh Tbilisi Tehran Tel_Aviv Yerevan'.split(' '),
);
const NORTH_ISLES = new Set(['Honolulu', 'Johnston']);
const SOUTH_ISLES = new Set(['Easter', 'Galapagos']);
const AFRICAN_SEA = new Set(['Antananarivo', 'Comoro', 'Mayotte', 'Mauritius', 'Reunion', 'Mahe']);

/**
 * Região da pessoa pelo fuso horário do aparelho. Não pergunta nada, não usa localização e nada disto sai do aparelho: só a
 * região vai ao servidor, como sempre foi. Nulo: o aparelho não conta o fuso, ou conta um que não é lugar nenhum (UTC).
 */
export function regionOf(zone: string): RegionId | null {
  const [area, city = ''] = zone.split('/');
  switch (area) {
    case 'America':
      return SOUTH.has(city) ? 'sam' : 'enam';
    case 'Brazil':
    case 'Chile':
      return 'sam';
    case 'US':
    case 'Canada':
    case 'Mexico':
      return 'enam';
    case 'Europe':
    case 'Arctic':
      return 'weur';
    case 'Atlantic':
      return city === 'Bermuda' ? 'enam' : city === 'Stanley' ? 'sam' : ['Cape_Verde', 'St_Helena'].includes(city) ? 'afr' : 'weur';
    case 'Africa':
      return 'afr';
    case 'Asia':
      return NEAR_EUROPE.has(city) ? 'weur' : 'apac';
    case 'Indian':
      return AFRICAN_SEA.has(city) ? 'afr' : 'apac';
    case 'Australia':
      return 'oc';
    case 'Pacific':
      return NORTH_ISLES.has(city) ? 'enam' : SOUTH_ISLES.has(city) ? 'sam' : 'oc';
    default:
      return null;
  }
}

export function homeRegion(): RegionId | null {
  try {
    return regionOf(Intl.DateTimeFormat().resolvedOptions().timeZone ?? '');
  } catch {
    return null;
  }
}
