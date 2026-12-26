import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { PanelEnv } from './env';

const sets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

/**
 * Quem é a pessoa deste pedido, ou `null` se não pode entrar.
 * Confere a assinatura do Cloudflare Access, o aplicativo, a validade e o e-mail. Faltou configuração: ninguém entra.
 */
export async function whoIs(request: Request, env: PanelEnv): Promise<string | null> {
  const token = request.headers.get('cf-access-jwt-assertion');
  const { TEAM_DOMAIN, POLICY_AUD, ADMIN_EMAIL } = env;
  if (!token || !TEAM_DOMAIN || !POLICY_AUD || !ADMIN_EMAIL) return null;
  const team = new URL(TEAM_DOMAIN);
  if (team.protocol !== 'https:' && team.hostname !== '127.0.0.1') return null;
  let keys = sets.get(team.origin);
  if (!keys) sets.set(team.origin, (keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', team))));
  try {
    const { payload } = await jwtVerify(token, keys, { issuer: team.origin, audience: POLICY_AUD, algorithms: ['RS256'], requiredClaims: ['exp', 'email'] });
    const email = String(payload.email).toLowerCase();
    return email === ADMIN_EMAIL.trim().toLowerCase() ? email : null;
  } catch {
    return null;
  }
}
