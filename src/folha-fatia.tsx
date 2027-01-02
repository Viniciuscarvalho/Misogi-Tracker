import { useState } from "preact/hooks";
import { type Dia, type Estado, limitarAoAno, type Meta, mudarMeta, periodoDaChave, porArea } from "./dominio";
import {
  anotarFatia,
  type Corte,
  DINHEIRO,
  deQuanto,
  ehFatiada,
  feitoAte,
  fimDa,
  folgas,
  type MetaFatiada,
  marcarFatia,
  medida,
  paraQuebrar,
  pedaco,
  quebrar,
  semPassos,
  sessoes,
  sugerirCorte,
  type TipoDeCorte,
  trechos,
  valorDoDia,
  vezesNaSemana,
} from "./fatia";
import { Erro } from "./formularios";
import { Barra, Campo, Folha, Icone } from "./pecas";
import type { FolhaAberta } from "./telas/tipos";
import { contar, diaCurto, diaLongo, lerNumero, NOME_DA_AREA, NOME_DO_PERIODO, numero } from "./textos";

interface Props {
  estado: Estado;
  hoje: Dia;
  mudar: (f: (e: Estado) => Estado) => void;
  fechar: () => void;
  abrir: (f: FolhaAberta) => void;
}

const trocarMeta = (e: Estado, m: Meta): Estado => ({ ...e, metas: e.metas.map((x) => (x.id === m.id ? m : x)) });
const deQue = (m: Meta) =>
  `${m.area ? NOME_DA_AREA[m.area] : "Sem área"}, ${NOME_DO_PERIODO[periodoDaChave(m.periodo)?.tipo ?? "ano"]}`;
const porSemana = (n: number) => (n === 7 ? "todo dia" : `${contar(n, "dia", "dias")} por semana`);

/** O pedaço em letra grande e o que ele soma até o fim. Muda enquanto a pessoa ajusta. */
function resumoDo(m: MetaFatiada, d: Dia, ano: number): [string, string] {
  const { corte } = m.fatia;
  const fim = `até ${diaCurto(fimDa(m, ano))}`;
  const ritmo = porSemana(vezesNaSemana(m, d, ano));
  if (corte.tipo === "valor") return [medida(m.fatia, pedaco(m, d, ano)), `por dia, ${ritmo}, ${fim}`];
  if (corte.tipo === "tempo") {
    const total = corte.minutos * sessoes(m, d, fimDa(m, ano), ano);
    return [medida(m.fatia, corte.minutos), `${ritmo}. São ${medida(m.fatia, total)} ${fim}`];
  }
  if (corte.tipo === "dias") {
    const sobram = folgas(m, d, ano);
    return [
      medida(m.fatia, corte.total),
      sobram >= 0
        ? `${ritmo}, com ${contar(sobram, "folga", "folgas")} ${fim}`
        : `Cabem ${contar(corte.total - corte.inicial + sobram, "dia", "dias")} ${fim}, e cada um conta`,
    ];
  }
  return [contar(corte.passos.length, "passo", "passos"), `um de cada vez, ${ritmo}`];
}

export function FolhaQuebrar({ id, ...p }: Props & { id?: string }) {
  const { estado, hoje, mudar, fechar } = p;
  const [qual, setQual] = useState(id);
  const dia = limitarAoAno(hoje, estado.ano);
  const inteiras = porArea(paraQuebrar(estado, dia)).flatMap((g) => g.metas);
  const meta = estado.metas.find((m) => m.id === qual);
  if (meta)
    return (
      <Folha key="uma" titulo={meta.fatia ? "Ajustar o dia" : "Quebrar em dias"} fechar={fechar}>
        <FormFatia
          key={meta.id}
          meta={meta}
          hoje={dia}
          ano={estado.ano}
          salvar={(m) => {
            mudar((e) => trocarMeta(e, m));
            // Veio da lista e ainda há metas inteiras: volta para ela, para quebrar a próxima.
            if (!id && inteiras.length > 1) setQual(undefined);
            else fechar();
          }}
          voltar={id ? undefined : () => setQual(undefined)}
        />
      </Folha>
    );
  return (
    <Folha key="lista" titulo="Qual meta entra no dia?" fechar={fechar}>
      {inteiras.length === 0 ? (
        <p>Todas as metas deste período já têm o seu pedaço no dia.</p>
      ) : (
        <ul class="inteiras">
          {inteiras.map((m) => {
            const { corte, vezes } = sugerirCorte(m, dia, estado.ano);
            const [grande] = resumoDo(quebrar(m, corte, vezes, dia, estado.ano), dia, estado.ano);
            return (
              <li key={m.id}>
                <button type="button" onClick={() => setQual(m.id)}>
                  <span>
                    <small>{deQue(m)}</small>
                    <b>{m.texto}</b>
                  </span>
                  <strong>{grande}</strong>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Folha>
  );
}

const TIPOS: [TipoDeCorte, string][] = [
  ["tempo", "Tempo por dia"],
  ["valor", "Juntar um total"],
  ["dias", "Tantos dias"],
  ["passos", "Passos em ordem"],
];

function FormFatia({
  meta,
  hoje,
  ano,
  salvar,
  voltar,
}: {
  meta: Meta;
  hoje: Dia;
  ano: number;
  salvar: (m: MetaFatiada) => void;
  voltar?: () => void;
}) {
  const [inicio] = useState(() => meta.fatia ?? sugerirCorte(meta, hoje, ano));
  const { corte: de } = inicio;
  const [tipo, setTipo] = useState<TipoDeCorte>(de.tipo);
  const [total, setTotal] = useState("total" in de ? numero(de.total) : "");
  const [inicial, setInicial] = useState("inicial" in de && de.inicial ? numero(de.inicial) : "");
  const [unidade, setUnidade] = useState(de.tipo === "valor" ? de.unidade : DINHEIRO);
  const [minutos, setMinutos] = useState(de.tipo === "tempo" ? de.minutos : 20);
  // Os passos já feitos não mudam mais: o campo mostra só os que faltam.
  const prontos = de.tipo === "passos" && meta.fatia ? de.passos.slice(0, feitoAte(meta.fatia)) : [];
  const [passos, setPassos] = useState(de.tipo === "passos" ? de.passos.slice(prontos.length).join("\n") : "");
  const [vezes, setVezes] = useState(inicio.vezes);
  const [erro, setErro] = useState("");

  const ler = (): Corte | string => {
    if (tipo === "tempo") return { tipo, minutos };
    if (tipo === "passos") {
      const lista = passos.split("\n").flatMap((t) => t.trim() || []);
      return lista.length > 0 ? { tipo, passos: [...prontos, ...lista] } : "Escreva pelo menos um passo.";
    }
    const n = lerNumero(total);
    const ja = inicial.trim() ? lerNumero(inicial) : 0;
    if (!n) return "Escreva o total com um número maior que zero.";
    if (ja === null && inicial.trim() !== "0") return "Escreva com um número o que você já tem.";
    if ((ja ?? 0) >= n) return "O que você já tem chega ao total. Dá para concluir a meta.";
    return tipo === "dias"
      ? { tipo, total: Math.round(n), inicial: Math.round(ja ?? 0) }
      : { tipo, total: n, unidade: unidade.trim() || DINHEIRO, inicial: ja ?? 0 };
  };
  const corte = ler();
  // Trocar o jeito de dividir muda a medida: o que foi marcado antes não se soma com a nova.
  const base = tipo === de.tipo || !meta.fatia ? meta : { ...meta, fatia: undefined };
  const nova = typeof corte === "string" ? null : quebrar(base, corte, vezes, hoje, ano);
  const [grande, sobre] = nova ? resumoDo(nova, hoje > nova.fatia.desde ? hoje : nova.fatia.desde, ano) : ["", ""];
  return (
    <form
      onInput={() => setErro("")}
      onSubmit={(ev) => {
        ev.preventDefault();
        if (nova) salvar(nova);
        else setErro(corte as string);
      }}
    >
      <p class="meta-inteira">
        <small>{deQue(meta)}</small>
        <b>{meta.texto}</b>
      </p>
      <div class="cortes" role="group" aria-label="Como dividir">
        {TIPOS.map(([t, nome]) => (
          <button
            type="button"
            key={t}
            aria-pressed={tipo === t}
            onClick={() => {
              setTipo(t);
              setErro("");
            }}
          >
            {nome}
          </button>
        ))}
      </div>
      {(tipo === "valor" || tipo === "dias") && (
        <div class="quantias">
          <Campo
            rotulo={tipo === "dias" ? "Dias no total" : "Total"}
            valor={total}
            mudar={setTotal}
            inputMode="decimal"
          />
          <Campo
            rotulo={tipo === "dias" ? "Já fiz" : "Já tenho"}
            valor={inicial}
            mudar={setInicial}
            inputMode="decimal"
            placeholder="0"
          />
          {tipo === "valor" && <Campo rotulo="Em" valor={unidade} mudar={setUnidade} maxLength={12} />}
        </div>
      )}
      {tipo === "passos" && (
        <Campo
          rotulo={prontos.length ? "Os próximos passos, um por linha" : "Um passo por linha"}
          valor={passos}
          mudar={setPassos}
          linhas={5}
          maxLength={3000}
          placeholder={"Pedir três orçamentos\nEscolher o material\nMarcar a visita"}
        />
      )}
      {tipo === "tempo" && (
        <Passador rotulo="Minutos por dia" valor={minutos} mudar={setMinutos} passo={5} min={5} max={240} />
      )}
      {tipo !== "dias" && (
        <Passador rotulo="Dias por semana" valor={vezes} mudar={setVezes} passo={1} min={1} max={7} />
      )}
      {base !== meta && meta.fatia && meta.fatia.feitas.length > 0 && (
        <p class="dica solta">Nesta divisão a conta recomeça. Para manter o que já andou, volte à anterior.</p>
      )}
      {nova && (
        <p class="conta-viva" aria-live="polite">
          <strong>{grande}</strong>
          <span>{sobre}</span>
        </p>
      )}
      <Erro texto={erro} />
      <button class="principal">{meta.fatia ? "Salvar" : "Pendurar em Hoje"}</button>
      {voltar && (
        <button type="button" class="texto" onClick={voltar}>
          Escolher outra meta
        </button>
      )}
    </form>
  );
}

function Passador({
  rotulo,
  valor,
  mudar,
  passo,
  min,
  max,
}: {
  rotulo: string;
  valor: number;
  mudar: (n: number) => void;
  passo: number;
  min: number;
  max: number;
}) {
  return (
    <div class="passador" role="group" aria-label={rotulo}>
      <span>{rotulo}</span>
      <button type="button" aria-label="Menos" disabled={valor <= min} onClick={() => mudar(valor - passo)}>
        <Icone nome="menos" />
      </button>
      <b aria-live="polite">{valor}</b>
      <button type="button" aria-label="Mais" disabled={valor >= max} onClick={() => mudar(valor + passo)}>
        <Icone nome="mais" />
      </button>
    </div>
  );
}

/** O pedaço de hoje dentro da semana, do mês e da meta inteira: por que o dia importa. */
export function FolhaDaFatia({ id, dia, estado, hoje, mudar, fechar, abrir }: Props & { id: string; dia: Dia }) {
  const m = estado.metas.find((x) => x.id === id);
  const [parando, setParando] = useState(false);
  if (!m || !ehFatiada(m)) return null;
  const { ano } = estado;
  const { corte } = m.fatia;
  const linhas = trechos(m, dia, ano);
  const feito = valorDoDia(m.fatia, dia);
  const acabaram = semPassos(m, dia);
  return (
    <Folha titulo="Do dia até a meta" fechar={fechar}>
      <p class="meta-inteira">
        <small>{deQue(m)}</small>
        <b>{m.texto}</b>
      </p>
      <ol class="trajeto">
        {linhas.slice(acabaram ? -1 : 0).map((t, i, todos) => (
          <li key={t.nome} style={{ width: `${52 + (48 * (i + 1)) / todos.length}%` }}>
            <b>{i === 0 && dia !== hoje && !acabaram ? diaLongo(dia) : t.nome}</b>
            <span>{deQuanto(m.fatia, t.tem, t.de)}</span>
            <Barra parte={t.de ? t.tem / t.de : 1} />
          </li>
        ))}
      </ol>
      {!acabaram && !m.feita && <Explicacao m={m} dia={dia} ano={ano} />}
      {acabaram ? (
        <>
          <button
            type="button"
            class="principal"
            onClick={() => {
              mudar((e) => mudarMeta(e, id, { feita: true }));
              fechar();
            }}
          >
            Concluir a meta
          </button>
          <button type="button" class="secundario" onClick={() => abrir({ tipo: "quebrar", id })}>
            Escrever os próximos passos
          </button>
        </>
      ) : corte.tipo === "valor" || corte.tipo === "tempo" ? (
        !(m.feita && !feito) && (
          <Anotar
            key={feito}
            m={m}
            dia={dia}
            hoje={hoje}
            ano={ano}
            anotar={(n) => mudar((e) => anotarFatia(e, id, dia, n))}
          />
        )
      ) : (
        !m.feita &&
        !feito && (
          <button type="button" class="principal" onClick={() => mudar((e) => marcarFatia(e, id, dia))}>
            {dia === hoje ? "Fiz hoje" : "Fiz nesse dia"}
          </button>
        )
      )}
      {parando ? (
        <div class="acoes" role="group" aria-label="Parar de quebrar">
          <button
            type="button"
            onClick={() => {
              mudar((e) => mudarMeta(e, id, { fatia: undefined }));
              fechar();
            }}
          >
            Parar e apagar o andamento
          </button>
          <button type="button" onClick={() => setParando(false)}>
            Manter
          </button>
        </div>
      ) : (
        <div class="acoes">
          {!acabaram && (
            <button type="button" onClick={() => abrir({ tipo: "quebrar", id })}>
              Ajustar
            </button>
          )}
          <button type="button" onClick={() => setParando(true)}>
            Tirar do dia
          </button>
        </div>
      )}
    </Folha>
  );
}

function Explicacao({ m, dia, ano }: { m: MetaFatiada; dia: Dia; ano: number }) {
  const { corte } = m.fatia;
  if (corte.tipo === "dias") {
    const sobram = folgas(m, dia, ano);
    return sobram > 0 ? (
      <p>
        Sobram <b>{contar(sobram, "folga", "folgas")}</b> até {diaCurto(fimDa(m, ano))}. Um dia em branco gasta uma, e a
        meta continua de pé.
      </p>
    ) : (
      <p>Daqui até {diaCurto(fimDa(m, ano))}, cada dia que você fizer conta inteiro.</p>
    );
  }
  if (corte.tipo === "valor")
    return <p>Se um dia passar em branco, o valor se espalha pelos próximos. Ninguém fica devendo.</p>;
  if (corte.tipo === "tempo") return <p>O que não couber hoje vai para o próximo dia livre da semana.</p>;
  const agora = feitoAte(m.fatia, dia);
  const feito = valorDoDia(m.fatia, dia) > 0;
  const [este, depois] = feito ? [corte.passos[agora + 1]] : [corte.passos[agora], corte.passos[agora + 1]];
  return este ? (
    <p>
      {feito ? "O próximo passo" : "Agora"}: <b>{este}</b>.{depois && ` Depois vem: ${depois}.`}
    </p>
  ) : (
    <p>Este era o último passo da lista.</p>
  );
}

function Anotar({
  m,
  dia,
  hoje,
  ano,
  anotar,
}: {
  m: MetaFatiada;
  dia: Dia;
  hoje: Dia;
  ano: number;
  anotar: (n: number) => void;
}) {
  const { corte } = m.fatia;
  const [valor, setValor] = useState(numero(valorDoDia(m.fatia, dia) || pedaco(m, dia, ano)));
  const [erro, setErro] = useState("");
  return (
    <form
      onInput={() => setErro("")}
      onSubmit={(ev) => {
        ev.preventDefault();
        const n = valor.trim() === "0" ? 0 : lerNumero(valor);
        if (n === null) return setErro("Use um número, ou 0 para desmarcar.");
        anotar(n);
      }}
    >
      <div class="anotar">
        <Campo
          rotulo={`${dia === hoje ? "Quanto foi hoje" : "Quanto foi nesse dia"} (${corte.tipo === "valor" ? corte.unidade : "minutos"})`}
          valor={valor}
          mudar={setValor}
          inputMode="decimal"
        />
        <button class="principal">Anotar</button>
      </div>
      <Erro texto={erro} />
    </form>
  );
}
