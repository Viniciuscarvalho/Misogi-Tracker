import { useState } from "preact/hooks";
import type { Estado } from "./dominio";
import { fasesComPremio } from "./jogo";
import { Campo, Folha } from "./pecas";

export function FolhaPremios({
  estado,
  mudar,
  fechar,
}: {
  estado: Estado;
  mudar: (f: (e: Estado) => Estado) => void;
  fechar: () => void;
}) {
  const fases = estado.plano ? fasesComPremio(estado.plano) : [];
  const [premios, setPremios] = useState(estado.premios);
  return (
    <Folha titulo="Um prêmio por fase" fechar={fechar}>
      <p>Escolha agora o que você ganha ao vencer cada chefão. Eles ficam só neste aparelho.</p>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          const limpos = Object.entries(premios).flatMap(([k, v]) => (v.trim() ? [[k, v.trim()]] : []));
          mudar((e) => ({ ...e, premios: Object.fromEntries(limpos) }));
          fechar();
        }}
      >
        {fases.map((f, i) => (
          <Campo
            key={f.periodo}
            rotulo={`Fase ${i + 1}: ${f.nome || f.titulo}`}
            valor={premios[f.periodo] ?? ""}
            mudar={(v) => setPremios((p) => ({ ...p, [f.periodo]: v }))}
            placeholder={i === 0 ? "Um jantar fora" : undefined}
          />
        ))}
        <button class="principal">Guardar os prêmios</button>
      </form>
    </Folha>
  );
}
