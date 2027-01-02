import { render } from "preact";
import { App } from "./app";
import { armazemLocal } from "./armazem";
import { manterAtualizado } from "./versao";
import "./estilo.css";
import "./portal.css";
import "./fatia.css";

render(<App armazem={armazemLocal(localStorage)} />, document.getElementById("app") as HTMLElement);

// Sem isto, o Safari do iPhone não mostra o estado de botão apertado.
document.addEventListener("touchstart", () => {}, { passive: true });

if (import.meta.env.PROD) {
  manterAtualizado();
  // Pede ao sistema para não limpar os dados quando faltar espaço.
  navigator.storage?.persist?.().catch(() => {});
}
