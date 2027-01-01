import { useState } from "preact/hooks";
import { anoDe, type Dia, type Estado, mesDe, novoEstado, trimestreDe, trocar } from "../dominio";
import { FormHabito, FormMisogi } from "../formularios";
import { Turma } from "../personagens";

/** No iPhone, o navegador e o app instalado guardam dados separados. */
const noSafari = (navigator as { standalone?: boolean }).standalone === false;

export function Inicio({
  hoje,
  comecar,
  restaurar,
}: {
  hoje: Dia;
  comecar: (e: Estado) => void;
  restaurar: () => void;
}) {
  const [passo, setPasso] = useState(0);
  const [estado, setEstado] = useState<Estado | null>(null);
  const ano = anoDe(hoje);
  const tri = trimestreDe(hoje) - 1;
  const ir = (n: number) => {
    setPasso(n);
    scrollTo(0, 0);
  };

  if (passo === 0)
    return (
      <main class="tela boas-vindas">
        <header>
          <h1>misogi</h1>
          <p class="frase">Um desafio difícil para {ano}. Um hábito novo por trimestre para chegar lá.</p>
        </header>
        <Turma
          membros={[
            { n: 0, humor: "minimo" },
            { n: 1, humor: "minimo" },
            { n: 2, humor: "minimo" },
            { n: 3, humor: "minimo" },
          ]}
        />
        <div class="rodape">
          {noSafari && (
            <div class="instalar">
              <b>Instale antes de começar</b>
              <p>
                Toque em Compartilhar e depois em "Adicionar à Tela de Início". Abra pelo ícone: o que você criar aqui
                no navegador não passa para o app instalado.
              </p>
            </div>
          )}
          <button type="button" class={noSafari ? "secundario" : "principal"} onClick={() => ir(1)}>
            {noSafari ? "Usar só no navegador" : `Montar meu ${ano}`}
          </button>
          <button type="button" class="texto" onClick={restaurar}>
            Já tenho uma cópia dos dados
          </button>
        </div>
      </main>
    );

  return (
    <main class="tela">
      <div class="passos" role="img" aria-label={`Passo ${passo} de 2`}>
        <i class="feito" />
        <i class={passo === 2 ? "feito" : ""} />
      </div>
      {passo === 1 ? (
        <>
          <header>
            <h1>O desafio</h1>
            <p class="frase">Um só, para marcar o ano inteiro.</p>
          </header>
          <FormMisogi
            key="misogi"
            inicial={estado?.misogi}
            acao="Continuar"
            salvar={(m) => {
              setEstado(novoEstado(ano, m));
              ir(2);
            }}
          />
        </>
      ) : (
        estado && (
          <>
            <header>
              <h1>O primeiro hábito</h1>
              <p class="frase">Este é o do {tri + 1}º trimestre. Os outros entram na turma depois.</p>
            </header>
            <FormHabito
              key="habito"
              indice={tri}
              ano={ano}
              hoje={hoje}
              inicial={null}
              acao={mesDe(hoje) === 12 ? "Começar" : "Começar o ano"}
              salvar={(h) => comecar({ ...estado, habitos: trocar(estado.habitos, tri, h) })}
            />
            <button type="button" class="texto" onClick={() => ir(1)}>
              Voltar ao desafio
            </button>
          </>
        )
      )}
    </main>
  );
}
