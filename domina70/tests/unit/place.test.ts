import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../src/config/net';
import { regionOf } from '../../src/net/place';

describe('região pelo fuso do aparelho', () => {
  it('cada um cai na sua', () => {
    const want: Record<string, string> = {
      'America/Sao_Paulo': 'sam', 'America/Manaus': 'sam', 'America/Argentina/Buenos_Aires': 'sam', 'America/Bogota': 'sam', 'Brazil/East': 'sam',
      'America/New_York': 'enam', 'America/Los_Angeles': 'enam', 'America/Indiana/Indianapolis': 'enam', 'America/Mexico_City': 'enam', 'Pacific/Honolulu': 'enam',
      'Europe/Lisbon': 'weur', 'Europe/Berlin': 'weur', 'Atlantic/Madeira': 'weur', 'Asia/Dubai': 'weur',
      'Asia/Tokyo': 'apac', 'Asia/Kolkata': 'apac', 'Australia/Sydney': 'oc', 'Pacific/Auckland': 'oc', 'Africa/Luanda': 'afr',
    };
    for (const [zone, region] of Object.entries(want)) expect(regionOf(zone), zone).toBe(region);
  });
  it('todo fuso de lugar tem região; UTC não é lugar', () => {
    for (const z of Intl.supportedValuesOf('timeZone')) if (z.includes('/') && !z.startsWith('Etc') && !z.startsWith('Antarctica')) expect(REGIONS, z).toContain(regionOf(z));
    expect(regionOf('UTC')).toBeNull();
    expect(regionOf('')).toBeNull();
  });
  it('nenhuma cidade brasileira fica de fora', () => {
    for (const c of 'Araguaina Bahia Belem Boa_Vista Campo_Grande Cuiaba Eirunepe Fortaleza Maceio Manaus Noronha Porto_Velho Recife Rio_Branco Santarem Sao_Paulo'.split(' ')) expect(regionOf(`America/${c}`)).toBe('sam');
  });
});
