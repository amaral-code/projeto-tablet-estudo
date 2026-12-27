type Native = { nativePromise?: (plugin: string, method: string, data: object) => Promise<unknown> };

let want = false;
let lock: { release(): Promise<void> } | null = null;

/** A tela do aparelho só fica acesa à força com a partida andando. Pausado ou no início, ela apaga como sempre. */
export function keepAwake(on: boolean): void {
  if (on === want) return;
  want = on;
  const app = (window as { Capacitor?: Native }).Capacitor;
  if (app?.nativePromise) return void app.nativePromise('Tela', 'acesa', { on }).catch(() => {});
  if (!on) {
    void lock?.release().catch(() => {});
    lock = null;
    return;
  }
  // Navegador que não tem ou que nega: a tela segue a regra do aparelho.
  void navigator.wakeLock?.request('screen').then(
    (l) => {
      if (want) lock = l;
      else void l.release();
    },
    () => {},
  );
}
