/** Como este aparelho entrega uma imagem: pelo compartilhar do sistema, baixando o arquivo ou de jeito nenhum. */
export type ShareWay = 'sistema' | 'baixar' | null;

type Win = { Capacitor?: { isNativePlatform?: () => boolean; nativePromise?: (plugin: string, method: string, data: object) => Promise<unknown> } };
/** O aplicativo do Android: a página de dentro dele não tem compartilhar, então quem abre é o EnviarPlugin. */
const shell = () => ((globalThis as Win).Capacitor?.isNativePlatform?.() ? (globalThis as Win).Capacitor : undefined);
/** Navegador de dentro de outro aplicativo: o link de baixar abre nada, sem dizer por quê. */
const INSIDE = /; wv\)|FBAN|FBAV|Instagram|TikTok|musical_ly|Bytedance/i;

/** Sem um caminho que funcione, quem chama não mostra o botão. */
export function shareWay(): ShareWay {
  const app = shell();
  if (app) return app.nativePromise ? 'sistema' : null;
  try {
    if (navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })) return 'sistema';
  } catch {
    // Navegador que tem a função e não aceita arquivo.
  }
  const ua = navigator.userAgent;
  const apple = /iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua);
  return apple || INSIDE.test(ua) ? null : 'baixar';
}

/**
 * Entrega a imagem e diz se deu certo. Tudo antes do pedido é feito na hora, sem espera: o navegador só abre o compartilhar
 * logo depois do toque. Fechar a janela sem escolher ninguém não é erro. Nada passa por servidor nosso.
 */
export async function shareImage(way: ShareWay, canvas: HTMLCanvasElement, name: string, text: string): Promise<boolean> {
  const url = canvas.toDataURL('image/png');
  const data = url.slice(url.indexOf(',') + 1);
  const app = shell();
  if (app)
    return (app.nativePromise?.('Enviar', 'imagem', { png: data, texto: text }) ?? Promise.reject()).then(
      () => true,
      () => false,
    );
  if (way === 'sistema') {
    const raw = atob(data);
    const file = new File([Uint8Array.from(raw, (ch) => ch.charCodeAt(0))], name, { type: 'image/png' });
    try {
      await navigator.share({ files: [file], text });
      return true;
    } catch (e) {
      return (e as Error).name === 'AbortError';
    }
  }
  if (way !== 'baixar') return false;
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  return true;
}
