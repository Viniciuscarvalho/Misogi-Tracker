import type { ComponentChildren } from "preact";

/** A turma do Misogi: um personagem por trimestre, no traço da referência "a turma da obra". */
export type Humor = "esperando" | "minimo" | "completo";

const TINTA = "#1a1a1a";
const VERDE = "#175b45";
const linha = {
  fill: "none",
  stroke: TINTA,
  "stroke-width": 4,
  "stroke-linecap": "round",
  "stroke-linejoin": "round",
} as const;
const TORSO = "M110 205C40 226 6 280 2 388H260C256 280 222 226 151 205C146 217 116 217 110 205Z";

function Rosto({ humor, barba }: { humor: Humor; barba?: boolean }) {
  return (
    <g {...linha}>
      <path d="M97 103Q108 97 121 101M141 101Q153 97 164 103" />
      {humor === "completo" ? (
        <path d="M104 123Q112 113 120 123M143 123Q151 113 159 123" />
      ) : (
        <g fill={TINTA} stroke="none">
          <circle cx="112" cy="121" r="5" />
          <circle cx="151" cy="121" r="5" />
        </g>
      )}
      <path d="M132 127C126 137 124 145 130 145L136 144" />
      <g stroke={barba ? "#fff" : TINTA}>
        {humor === "completo" ? (
          <path d="M113 159Q131 180 149 159Z" fill="#fff" />
        ) : humor === "minimo" ? (
          <path d="M114 160Q131 174 148 160" />
        ) : (
          <path d="M119 163Q131 168 143 163" />
        )}
      </g>
    </g>
  );
}

interface Corpo {
  escuro?: boolean;
  tras?: ComponentChildren;
  frente: ComponentChildren;
  peito: ComponentChildren;
  barba?: boolean;
}

const TURMA: [Corpo, Corpo, Corpo, Corpo] = [
  // trimestre 1: a faixa na testa, para começar
  {
    tras: (
      <path
        d="M190 92L224 78L219 96L232 108L192 100Z"
        fill={VERDE}
        stroke={TINTA}
        stroke-width="4"
        stroke-linejoin="round"
      />
    ),
    frente: (
      <>
        <path d="M68 96C58 40 92 12 130 12C172 12 204 42 193 96Z" fill={TINTA} />
        <path
          d="M69 78Q131 62 192 78V99Q131 83 69 99Z"
          fill={VERDE}
          stroke={TINTA}
          stroke-width="4"
          stroke-linejoin="round"
        />
      </>
    ),
    peito: (
      // Um sol, e não o portal: o portal é só do que pertence ao misogi.
      <circle cx="181" cy="296" r="13" fill={VERDE} />
    ),
  },
  // trimestre 2: o chapéu de quem foi explorar
  {
    escuro: true,
    tras: <path d="M66 80C48 120 62 160 44 186H92V80ZM195 80C213 120 199 160 217 186H169V80Z" fill={TINTA} />,
    frente: (
      <>
        <path d="M70 100V84H192V100Q172 86 131 86Q90 86 70 100Z" fill={TINTA} />
        <path d="M84 74C86 34 100 20 131 20C162 20 176 34 178 74Z" fill={VERDE} stroke={TINTA} stroke-width="4" />
        <path d="M86 60Q131 72 176 60" {...linha} stroke="#97b5ab" />
        <path
          d="M84 72C60 76 46 84 42 96Q131 76 220 96C216 84 202 76 178 72Q131 82 84 72Z"
          fill={VERDE}
          stroke={TINTA}
          stroke-width="4"
          stroke-linejoin="round"
        />
      </>
    ),
    peito: <path d="M108 322L128 288L138 304L144 296L158 322Z" fill={VERDE} />,
  },
  // trimestre 3: óculos e lápis, para estudar
  {
    tras: (
      <g fill={TINTA}>
        {[
          [66, 82, 22],
          [74, 48, 25],
          [104, 26, 26],
          [140, 22, 27],
          [174, 40, 26],
          [194, 74, 23],
        ].map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} />
        ))}
      </g>
    ),
    frente: (
      <>
        <path d="M70 102C66 50 100 34 131 34C162 34 196 50 192 102Q176 76 131 76Q86 76 70 102Z" fill={TINTA} />
        <g {...linha} stroke={VERDE} stroke-width="5">
          <circle cx="111" cy="121" r="19" />
          <circle cx="152" cy="121" r="19" />
          <path d="M130 118Q131.5 116 133 118M92 117L72 113M171 117L190 113" />
        </g>
      </>
    ),
    peito: (
      <>
        <path d="M176 274V296M189 274V298" {...linhaDe(VERDE)} stroke-width="6" />
        <path d="M164 280V314H202V280" {...linha} />
      </>
    ),
  },
  // trimestre 4: coque, barba e bandeira, para chegar
  {
    escuro: true,
    barba: true,
    tras: <circle cx="131" cy="18" r="21" fill={TINTA} />,
    frente: (
      <>
        <path
          d="M70 104C62 52 98 32 131 32C164 32 200 52 192 104C182 82 160 72 131 72C102 72 80 82 70 104Z"
          fill={TINTA}
        />
        <path d="M113 34H149" {...linhaDe(VERDE)} stroke-width="8" />
        <path
          d="M70 128C78 142 96 148 112 148Q131 140 150 148C166 148 184 142 192 128C192 176 166 212 131 212C96 212 70 176 70 128Z"
          fill={TINTA}
        />
      </>
    ),
    peito: (
      <path
        d="M118 326V282L150 292L118 304"
        fill={VERDE}
        stroke={VERDE}
        stroke-width="5"
        stroke-linejoin="round"
        stroke-linecap="round"
      />
    ),
  },
];

function linhaDe(cor: string) {
  return { fill: "none", stroke: cor, "stroke-linecap": "round", "stroke-linejoin": "round" } as const;
}

/** Um braço erguido: tubo com contorno, desenhado como dois traços. */
function Braco({ d, mao, escuro }: { d: string; mao: [number, number]; escuro?: boolean }) {
  return (
    <>
      <path d={d} fill="none" stroke={TINTA} stroke-width="46" stroke-linecap="round" stroke-linejoin="round" />
      <path
        d={d}
        fill="none"
        stroke={escuro ? TINTA : "#fff"}
        stroke-width="38"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx={mao[0]} cy={mao[1]} r="19" fill="#fff" stroke={TINTA} stroke-width="4" />
    </>
  );
}

/** Sozinho, a pessoa abre os braços. Em grupo, ergue por cima das cabeças, para não cobrir o rosto de ninguém. */
function Bracos({ n, altos }: { n: number; altos?: boolean }) {
  const { escuro } = TURMA[n] ?? TURMA[0];
  return altos ? (
    <>
      <Braco d="M40 262Q6 150 20 4" mao={[21, -30]} escuro={escuro} />
      <Braco d="M222 262Q256 150 242 4" mao={[241, -30]} escuro={escuro} />
    </>
  ) : (
    <>
      <Braco d="M34 262Q-8 214 4 150" mao={[5, 116]} escuro={escuro} />
      <Braco d="M228 262Q270 214 258 150" mao={[257, 116]} escuro={escuro} />
    </>
  );
}

function Figura({ n, humor, bracos = true }: { n: number; humor: Humor; bracos?: boolean }) {
  const c = TURMA[n] ?? TURMA[0];
  const festa = humor === "completo";
  return (
    <>
      {festa && bracos && <Bracos n={n} />}
      {c.tras}
      <path d={TORSO} fill={c.escuro ? TINTA : "#fff"} stroke={TINTA} stroke-width="4" stroke-linejoin="round" />
      {!festa && (
        <path d="M46 304Q53 344 53 388M216 304Q209 344 209 388" {...linha} stroke={c.escuro ? "#fff" : TINTA} />
      )}
      <path
        d="M110 176V205C116 217 146 217 151 205V176Z"
        fill="#fff"
        stroke={TINTA}
        stroke-width="4"
        stroke-linejoin="round"
      />
      <circle cx="68" cy="118" r="13" fill="#fff" stroke={TINTA} stroke-width="4" />
      <circle cx="194" cy="118" r="13" fill="#fff" stroke={TINTA} stroke-width="4" />
      <path d="M70 84C68 148 92 185 131 185C170 185 194 148 192 84Z" fill="#fff" stroke={TINTA} stroke-width="4" />
      {c.frente}
      <Rosto humor={humor} barba={c.barba} />
      {c.peito}
    </>
  );
}

export function Personagem({ n, humor = "esperando", sombra }: { n: number; humor?: Humor; sombra?: boolean }) {
  return (
    <svg class={sombra ? "personagem sombra" : "personagem"} viewBox="0 -6 262 392" aria-hidden="true">
      <Figura n={n} humor={humor} />
    </svg>
  );
}

/** Só a cabeça, para marcar onde a pessoa está no caminho. */
export const Cabeca = ({ n, ...lugar }: { n: number; x: number; y: number; width: number; height: number }) => (
  <svg viewBox="40 -8 184 198" aria-hidden="true" {...lugar}>
    <Figura n={n} humor="minimo" />
  </svg>
);

const PASSO = 148;

/** A turma lado a lado, do mesmo chão. Cresce com um personagem por trimestre. */
export function Turma({ membros }: { membros: { n: number; humor: Humor }[] }) {
  const largura = 262 + PASSO * (membros.length - 1);
  const sozinho = membros.length === 1;
  const lugar = (i: number) => `translate(${i * PASSO} ${i % 2 ? 26 : 0})`;
  return (
    <svg class="turma" viewBox={`-16 -6 ${largura + 32} 392`} aria-hidden="true">
      {!sozinho &&
        membros.map(
          ({ n, humor }, i) =>
            humor === "completo" && (
              <g key={n} transform={lugar(i)}>
                <g class="pulo">
                  <Bracos n={n} altos />
                </g>
              </g>
            ),
        )}
      {membros.map(({ n, humor }, i) => (
        <g key={n} transform={lugar(i)}>
          <g key={humor} class={humor === "esperando" ? undefined : "pulo"}>
            <Figura n={n} humor={humor} bracos={sozinho} />
          </g>
        </g>
      ))}
    </svg>
  );
}

const DESENHOS = [
  // trilha, panela, barraca, onda, bússola, fogueira
  <>
    <path d="M8 78L38 24L54 50L64 36L90 78Z" />
    <path d="M29 40L38 24L47 39L40 45L35 39Z" fill={VERDE} />
  </>,
  <>
    <path d="M20 42H78V68Q78 80 66 80H32Q20 80 20 68Z" />
    <path d="M14 42H84M8 54H20M78 54H90" />
    <path d="M40 30Q34 24 40 17M56 30Q50 24 56 17" stroke={VERDE} />
  </>,
  <>
    <path d="M50 20L12 78H88Z" />
    <path d="M50 42L36 78H64Z" fill={VERDE} />
    <path d="M50 20L46 12M50 20L54 12" />
  </>,
  <>
    <circle cx="68" cy="28" r="10" fill={VERDE} />
    <path d="M8 60Q20 44 32 60T56 60T80 60T92 56M8 78Q20 62 32 78T56 78T80 78T92 74" />
  </>,
  <>
    <circle cx="50" cy="50" r="34" />
    <path d="M64 36L56 56L36 64L44 44Z" fill={VERDE} />
  </>,
  <>
    <path d="M50 16C54 34 74 38 74 58C74 72 62 78 50 78C38 78 26 72 26 58C26 46 36 44 38 32C46 36 50 28 50 16Z" />
    <path d="M50 50C52 58 60 60 60 68C60 74 55 78 50 78C45 78 40 74 40 68C40 60 48 58 50 50Z" fill={VERDE} />
    <path d="M22 88H78" />
  </>,
];

export const Desenho = ({ n }: { n: number }) => (
  <svg class="desenho" viewBox="0 0 100 96" aria-hidden="true" {...linha}>
    {DESENHOS[n]}
  </svg>
);

/** O portal do Misogi, usado onde o desafio aparece. */
export const Portal = () => (
  <svg class="portal" viewBox="0 0 100 90" aria-hidden="true" {...linhaDe("currentColor")} stroke-width="6">
    <path d="M6 14Q50 26 94 14M18 38H82M28 22V84M72 22V84M50 24V38" />
  </svg>
);

/** O que cada fase do plano põe na mão de quem sobe: régua, lupa, livro, laço, martelo e maleta. */
const FERRAMENTAS = [
  <>
    <path d="M196 362V176H232V362Z" fill="#fff" />
    <path d="M196 210H214M196 244H222M196 278H214M196 312H222" />
  </>,
  <>
    <path d="M214 350V268" stroke-width="18" />
    <circle cx="214" cy="222" r="44" fill="#fff" />
    <path d="M192 214Q198 196 216 194" stroke={VERDE} />
  </>,
  <>
    <path d="M150 262L204 274L258 262V350L204 362L150 350Z" fill={VERDE} />
    <path d="M204 274V362" stroke="#fff" />
  </>,
  <>
    <ellipse cx="216" cy="222" rx="50" ry="26" />
    <path d="M216 248Q250 290 214 350" />
  </>,
  <>
    <path d="M214 356V226" stroke-width="18" />
    <path d="M170 184H246L262 206L246 228H170Z" fill={VERDE} />
  </>,
  <>
    <path d="M196 284V264H232V284" />
    <path d="M154 284H274V366H154Z" fill={VERDE} />
    <path d="M154 318H274" stroke="#fff" />
  </>,
];

/** Alguém da turma de corpo inteiro, com a ferramenta da fase. */
export function Heroi({ n, humor }: { n: number; humor: Humor }) {
  const ferramenta = FERRAMENTAS[n % FERRAMENTAS.length];
  return (
    <svg class="de-pe" viewBox="0 -6 262 450" aria-hidden="true">
      <path d="M84 380V432H62M178 380V432H200" {...linha} stroke-width="26" />
      <Figura n={n % TURMA.length} humor={humor} />
      <g {...linha}>{ferramenta}</g>
      {n % FERRAMENTAS.length !== 2 && (
        <circle cx="212" cy="344" r="21" fill="#fff" {...{ stroke: TINTA }} stroke-width="4" />
      )}
    </svg>
  );
}

/** O chefão. Um olho é pintado ao fazer o voto; o outro, só quando ele é cumprido. */
export const Daruma = ({ olhos }: { olhos: 0 | 1 | 2 }) => (
  <svg class="daruma" viewBox="0 0 120 120" aria-hidden="true" {...linha}>
    <path d="M60 5C92 5 113 32 113 66C113 97 94 115 60 115C26 115 7 97 7 66C7 32 28 5 60 5Z" fill={VERDE} />
    <path d="M60 24C84 20 99 34 98 54C97 74 80 82 60 82C40 82 23 74 22 54C21 34 36 20 60 24Z" fill="#fff" />
    <path d="M29 41Q38 29 52 38M91 41Q82 29 68 38" stroke-width="7" />
    <circle cx="43" cy="54" r="10" fill="#fff" />
    <circle cx="77" cy="54" r="10" fill="#fff" />
    <g fill={TINTA} stroke="none">
      {olhos > 0 && <circle cx="43" cy="54" r="6" />}
      {olhos > 1 && <circle class="olho" cx="77" cy="54" r="6" />}
    </g>
    <path d="M60 56V63M49 72Q60 66 71 72" />
    <path d="M40 94Q60 106 80 94M50 92Q60 97 70 92" stroke="#fff" />
  </svg>
);
