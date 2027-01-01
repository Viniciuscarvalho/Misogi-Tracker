import { useState } from "preact/hooks";
import {
  AREAS,
  type Area,
  type Dia,
  type Habito,
  inicioDo,
  inicioDoMes,
  inicioSugerido,
  limitarAoAno,
  type Misogi,
  mudarAgenda,
} from "./dominio";
import { Campo } from "./pecas";
import { lerNumero, NOME_DA_AREA, SEMANA } from "./textos";

const CHANCES = [
  ["Quase certa", "Talvez esteja fácil demais. Aumente até dar um frio na barriga."],
  ["Uns 50%", "É esse o ponto. Difícil o bastante para definir o ano."],
  ["Quase nenhuma", "Diminua um pouco. A ideia é ter uma chance real de conseguir."],
] as const;

export function FormMisogi({
  inicial,
  salvar,
  acao,
}: {
  inicial?: Misogi;
  salvar: (m: Omit<Misogi, "concluidoEm">) => void;
  acao: string;
}) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? "");
  const [motivo, setMotivo] = useState(inicial?.motivo ?? "");
  const [alvo, setAlvo] = useState(inicial ? String(inicial.alvo).replace(".", ",") : "");
  const [unidade, setUnidade] = useState(inicial?.unidade ?? "");
  const [chance, setChance] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  return (
    <form
      onInput={() => setErro("")}
      onSubmit={(e) => {
        e.preventDefault();
        const n = lerNumero(alvo);
        if (!titulo.trim()) return setErro("Escreva qual é o desafio.");
        if (!n) return setErro("O total precisa ser um número maior que zero.");
        if (!unidade.trim()) return setErro("Diga o que você vai contar, como livros, km ou etapas.");
        salvar({ titulo: titulo.trim(), motivo: motivo.trim(), alvo: n, unidade: unidade.trim() });
      }}
    >
      <Campo rotulo="Meu desafio do ano" valor={titulo} mudar={setTitulo} placeholder="Ler 30 livros técnicos" />
      <div class="dupla">
        <Campo rotulo="Total" valor={alvo} mudar={setAlvo} placeholder="30" inputMode="decimal" />
        <Campo rotulo="O que contar" valor={unidade} mudar={setUnidade} placeholder="livros" maxLength={20} />
      </div>
      <p class="dica solta">Não tem um número natural? Divida em etapas e conte as etapas.</p>
      <Campo
        rotulo="Por que isso importa"
        valor={motivo}
        mudar={setMotivo}
        linhas={2}
        placeholder="Para reler nos dias difíceis"
      />
      {!inicial && (
        <fieldset class="escolha">
          <legend>Qual a chance de dar certo?</legend>
          <div class="opcoes">
            {CHANCES.map(([nome], i) => (
              <button type="button" key={nome} aria-pressed={chance === i} onClick={() => setChance(i)}>
                {nome}
              </button>
            ))}
          </div>
          <p class="dica" aria-live="polite">
            {chance === null ? "Mire em 50%, sem colocar sua saúde em risco." : CHANCES[chance]?.[1]}
          </p>
        </fieldset>
      )}
      <Erro texto={erro} />
      <button class="principal">{acao}</button>
    </form>
  );
}

export function FormHabito({
  indice,
  ano,
  hoje,
  inicial,
  salvar,
  acao,
}: {
  indice: number;
  ano: number;
  hoje: Dia;
  inicial: Habito | null;
  salvar: (h: Habito) => void;
  acao: string;
}) {
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [area, setArea] = useState<Area | null>(inicial?.area ?? null);
  const [meta, setMeta] = useState(inicial?.meta ?? "");
  const [minimo, setMinimo] = useState(inicial?.minimo ?? "");
  const [dias, setDias] = useState(inicial?.agendas.at(-1)?.dias ?? [0, 1, 2, 3, 4, 5, 6]);
  const [desde, setDesde] = useState(inicial?.agendas[0]?.desde ?? inicioSugerido(indice, ano, hoje));
  const [erro, setErro] = useState("");
  const comecou = !!inicial && inicioDo(inicial) < hoje;
  return (
    <form
      onInput={() => setErro("")}
      onSubmit={(e) => {
        e.preventDefault();
        if (!nome.trim()) return setErro("Dê um nome ao hábito.");
        if (!area) return setErro("Escolha a que o hábito pertence.");
        if (!meta.trim()) return setErro("Escreva a meta de um dia normal.");
        if (!minimo.trim()) return setErro("Defina o mínimo viável. É ele que segura a corrente nos dias difíceis.");
        if (dias.length === 0) return setErro("Escolha pelo menos um dia da semana.");
        if (!desde) return setErro("Escolha a data de início.");
        salvar({
          nome: nome.trim(),
          area,
          meta: meta.trim(),
          minimo: minimo.trim(),
          agendas: mudarAgenda(inicial?.agendas ?? [], { desde: limitarAoAno(desde, ano), dias }, hoje),
        });
      }}
    >
      <Campo rotulo="Hábito" valor={nome} mudar={setNome} placeholder="Estudar" maxLength={40} />
      <fieldset class="escolha">
        <legend>Este hábito é parte de</legend>
        <div class="areas">
          {AREAS.map((a) => (
            <button
              type="button"
              key={a}
              aria-pressed={area === a}
              onClick={() => {
                setArea(a);
                setErro("");
              }}
            >
              {NOME_DA_AREA[a]}
            </button>
          ))}
        </div>
        <p class="dica" aria-live="polite">
          {area === "misogi"
            ? "Cada vez que você marcar este hábito, o dia do misogi também fica marcado."
            : area
              ? `Não mexe no misogi. Cada marca conta na área ${NOME_DA_AREA[area]}.`
              : "Se ele ajuda no seu desafio do ano, é Misogi. Se é de outra parte da vida, escolha a área."}
        </p>
      </fieldset>
      <Campo rotulo="Num dia normal" valor={meta} mudar={setMeta} placeholder="45 minutos" maxLength={50} />
      <Campo
        rotulo="Mínimo viável"
        valor={minimo}
        mudar={setMinimo}
        placeholder="Ler 2 páginas"
        maxLength={50}
        dica="Tão pequeno que dá para fazer cansado."
      />
      <fieldset class="escolha">
        <legend>Dias da semana</legend>
        <div class="dias">
          {SEMANA.map((s, i) => (
            <button
              type="button"
              key={s}
              aria-label={s}
              aria-pressed={dias.includes(i)}
              onClick={() => setDias(dias.includes(i) ? dias.filter((d) => d !== i) : [...dias, i].sort())}
            >
              {s[0]?.toUpperCase()}
            </button>
          ))}
        </div>
      </fieldset>
      {comecou ? (
        <p class="dica solta">Mudar os dias vale de hoje em diante. O que já passou fica como está.</p>
      ) : (
        <Campo
          rotulo="Começa em"
          type="date"
          valor={desde}
          mudar={setDesde}
          min={inicioDoMes(ano, 1)}
          max={`${ano}-12-31`}
        />
      )}
      <Erro texto={erro} />
      <button class="principal">{acao}</button>
    </form>
  );
}

export const Erro = ({ texto }: { texto: string }) => (
  <p class="erro" role="alert">
    {texto}
  </p>
);
