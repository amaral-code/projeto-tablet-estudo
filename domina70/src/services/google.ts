/** Botão oficial do Google. Só carrega quando a tela de entrar abre: quem joga sem conta nunca fala com o Google. */
interface GoogleId {
  initialize(o: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode: 'popup' }): void;
  renderButton(box: HTMLElement, o: Record<string, string | number>): void;
}
const SCRIPT = 'https://accounts.google.com/gsi/client';
let loading: Promise<GoogleId> | null = null;

/** O Google recusa a própria tela dentro de aplicativo que embrulha página: lá é preciso o botão nativo. */
export function googleWorksHere(): boolean {
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !cap?.isNativePlatform?.();
}

function load(): Promise<GoogleId> {
  loading ??= new Promise<GoogleId>((ok, fail) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => {
      const id = (window as { google?: { accounts?: { id?: GoogleId } } }).google?.accounts?.id;
      if (id) ok(id);
      else fail(new Error('google'));
    };
    s.onerror = () => fail(new Error('google'));
    document.head.append(s);
  }).catch((e: unknown) => {
    loading = null;
    throw e;
  });
  return loading;
}

export async function googleButton(box: HTMLElement, clientId: string, lang: 'pt' | 'en' | 'es', done: (credential: string) => void): Promise<void> {
  const id = await load();
  id.initialize({ client_id: clientId, ux_mode: 'popup', callback: (r) => r.credential && done(r.credential) });
  id.renderButton(box, { type: 'standard', theme: 'outline', size: 'large', shape: 'rectangular', text: 'continue_with', logo_alignment: 'center', width: Math.min(320, Math.max(220, box.clientWidth)), locale: lang === 'pt' ? 'pt-BR' : lang });
}
