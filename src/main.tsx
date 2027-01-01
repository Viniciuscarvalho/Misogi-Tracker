import { render } from "preact";
import { App } from "./app";
import { armazemLocal } from "./armazem";
import "./estilo.css";

render(<App armazem={armazemLocal(localStorage)} />, document.getElementById("app") as HTMLElement);

if (import.meta.env.PROD) {
  navigator.serviceWorker?.register("./sw.js").catch(() => {});
  // Pede ao sistema para não limpar os dados quando faltar espaço.
  navigator.storage?.persist?.().catch(() => {});
}
