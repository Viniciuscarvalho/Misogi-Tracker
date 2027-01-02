import type { ComponentChildren } from "preact";
import { useEffect, useId, useRef, useState } from "preact/hooks";
import type { Area } from "./dominio";
import { NOME_DA_AREA } from "./textos";

export function Folha({
  titulo,
  fechar,
  children,
}: {
  titulo: string;
  fechar: () => void;
  children: ComponentChildren;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [saindo, setSaindo] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const sair = () => {
    setSaindo(true);
    setTimeout(() => ref.current?.close(), 180);
  };
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: o Esc já fecha o dialog; o clique é só para o fundo
    <dialog
      ref={ref}
      class={saindo ? "folha saindo" : "folha"}
      aria-labelledby={id}
      onClose={fechar}
      onClick={(e) => e.target === ref.current && sair()}
    >
      <div class="folha-corpo">
        <div class="folha-topo">
          <h2 id={id}>{titulo}</h2>
          <button type="button" class="redondo" aria-label="Fechar" onClick={sair}>
            <Icone nome="x" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

interface CampoProps {
  rotulo: string;
  valor: string;
  mudar: (v: string) => void;
  dica?: string;
  linhas?: number;
  placeholder?: string;
  inputMode?: "decimal";
  type?: "date" | "time" | "url";
  min?: string;
  max?: string;
  maxLength?: number;
}

export function Campo({
  rotulo,
  valor,
  mudar,
  dica,
  linhas,
  type,
  maxLength = linhas ? 300 : 80,
  ...resto
}: CampoProps) {
  const id = useId();
  // Os tipos do Preact separam "text" e "date" em ramos diferentes; para este campo os dois são iguais.
  const tipo = { type: type ?? "text" } as { type: "text" };
  return (
    <div class="campo">
      <label for={id}>{rotulo}</label>
      {linhas ? (
        <textarea
          id={id}
          rows={linhas}
          value={valor}
          placeholder={resto.placeholder}
          maxLength={maxLength}
          onInput={(e) => mudar(e.currentTarget.value)}
        />
      ) : (
        <input
          id={id}
          {...tipo}
          autocomplete="off"
          maxLength={maxLength}
          {...resto}
          value={valor}
          onInput={(e) => mudar(e.currentTarget.value)}
        />
      )}
      {dica && <p class="dica">{dica}</p>}
    </div>
  );
}

const ICONES = {
  hoje: <path d="M4 12.5L9.5 18L20 6.5" />,
  metas: <path d="M5 5H10V10H5ZM14 5H19V10H14ZM5 14H10V19H5ZM14 14H19V19H14Z" />,
  misogi: <path d="M3 5Q12 8 21 5M6 10.5H18M7.5 7V20M16.5 7V20" />,
  aventuras: <path d="M3 19L9.5 7L13 13L15 10L21 19Z" />,
  x: <path d="M6 6L18 18M18 6L6 18" />,
  esquerda: <path d="M15 5L8 12L15 19" />,
  direita: <path d="M9 5L16 12L9 19" />,
  vida: <path d="M12 20L4.5 12.5A4.6 4.6 0 0 1 12 7.2A4.6 4.6 0 0 1 19.5 12.5Z" />,
  menos: <path d="M5 12H19" />,
  mais: <path d="M12 5V19M5 12H19" />,
};
export const Icone = ({ nome }: { nome: keyof typeof ICONES }) => (
  <svg class="icone" viewBox="0 0 24 24" aria-hidden="true">
    {ICONES[nome]}
  </svg>
);

/** Troca o conteúdo mostrando para que lado se andou. Na primeira vez, nada se move. */
export function Passagem({ ordem, children }: { ordem: number; children: ComponentChildren }) {
  const antes = useRef(ordem);
  const sentido = useRef("");
  if (ordem !== antes.current) {
    sentido.current = ordem > antes.current ? "indo" : "voltando";
    antes.current = ordem;
  }
  return (
    <div class="passagem">
      <div key={ordem} class={`passo ${sentido.current}`}>
        {children}
      </div>
    </div>
  );
}

/** A que um hábito pertence. O misogi vem cheio, com o portal; as outras áreas, só no contorno. */
export const EtiquetaDaArea = ({ area }: { area: Area | null }) => (
  <span class={`etiqueta ${area === "misogi" ? "do-misogi" : ""} ${area ? "" : "sem-area"}`}>
    {area === "misogi" && <Icone nome="misogi" />}
    {area ? NOME_DA_AREA[area] : "Escolher a área"}
  </span>
);

/** Quanto já andou, de 0 a 1. Um começo pequeno também aparece. */
export const Barra = ({ parte }: { parte: number }) => (
  <span class="medidor" aria-hidden="true">
    <i style={{ transform: `scaleX(${parte > 0 ? Math.max(0.02, Math.min(1, parte)) : 0})` }} />
  </span>
);
