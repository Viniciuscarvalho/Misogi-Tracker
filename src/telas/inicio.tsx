import { useState } from "preact/hooks";
import { anoDe, type Dia, type Estado, mesDe, novoEstado, trimestreDe, trocar } from "../dominio";
import { FormHabito, FormMisogi } from "../formularios";
import { Titulo } from "../pecas";
import { Personagem } from "../personagens";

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
        <Titulo antes="meu ano" verde="misogi" legenda="um desafio, o ano inteiro" />
        <div class="turma">
          {[0, 1, 2, 3].map((n) => (
            <div class="cartao" key={n}>
              <Personagem n={n} humor={n === 0 ? "completo" : "minimo"} />
            </div>
          ))}
        </div>
        <div class="rodape">
          <button type="button" class="principal" onClick={() => ir(1)}>
            Montar meu {ano}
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
          <Titulo antes="o" verde="desafio" legenda="um só, para marcar o ano" />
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
            <Titulo antes="o primeiro" verde="hábito" legenda={`o do ${tri + 1}º trimestre. os outros vêm depois`} />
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
