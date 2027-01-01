/**
 * O iPhone guarda o app aberto por dias e só procura versão nova quando a página carrega. Por isso o app
 * procura sempre que volta para a frente e troca de versão sozinho, sem interromper quem está escrevendo.
 */
export function manterAtualizado() {
  const { serviceWorker } = navigator;
  if (!serviceWorker) return;
  // Avisa ao sw.js que esta versão cuida da própria troca.
  caches.open("atualiza-sozinho").catch(() => {});
  const registro = serviceWorker.register("./sw.js").catch(() => null);
  let jaTinha = !!serviceWorker.controller;
  let esperando = false;
  const trocar = () => {
    if (!esperando) return;
    const ocupado =
      document.querySelector("dialog[open]") || document.activeElement?.matches("input, textarea, select");
    if (document.visibilityState === "visible" && ocupado) return;
    esperando = false;
    location.reload();
  };
  serviceWorker.addEventListener("controllerchange", () => {
    // A primeira instalação também avisa, mas aí não há nada para trocar.
    esperando = jaTinha;
    jaTinha = true;
    trocar();
  });
  document.addEventListener("visibilitychange", () => {
    trocar();
    if (document.visibilityState === "visible") registro.then((r) => r?.update()).catch(() => {});
  });
}
