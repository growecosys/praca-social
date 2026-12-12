import { getPracaUser } from "../lib/praca-auth";
import { env } from "../lib/env";
import { commonCalendar } from "../lib/common-space";
import { pracaDeadline, storyOverview } from "../lib/story-overview";

async function recentCircles() {
  const user = await getPracaUser();
  if (!user?.profileComplete) return [];
  // Fetch no message text or authors. Only the member's own active groups can appear.
  const rows = await env.DB.prepare(
    `SELECT c.id, c.name, c.emblem, recent.created_at AS stamp
       FROM circle_members cm
       JOIN circles c ON c.id = cm.circle_id
       JOIN circle_messages recent ON recent.id = (
         SELECT m.id FROM circle_messages m
         WHERE m.circle_id = c.id ORDER BY m.id DESC LIMIT 1
       )
       WHERE cm.user_id = ? AND cm.status = 'active'
         AND c.deleted_at IS NULL AND c.status <> 'archived' AND c.chat_enabled = 1
       ORDER BY recent.id DESC LIMIT 3`
  ).bind(user.id).all<{ id: number; name: string; emblem: string; stamp: string }>();
  return rows.results;
}

function messageDate(stamp: string) {
  const d = new Date(stamp.includes("T") ? stamp : stamp.replace(" ", "T") + "Z");
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString("pt-BR", {
    day: "numeric", month: "short", year: "numeric", timeZone: "America/Sao_Paulo",
  }) : "";
}

export default async function MuralNotices() {
  const now = new Date();
  const [vote, story, groups] = await Promise.all([
    env.DB.prepare(
      "SELECT COUNT(*) AS count, MIN(closes_at) AS deadline FROM common_proposals WHERE status = 'open' AND closes_at > ?",
    )
      .bind(now.toISOString())
      .first<{ count: number; deadline: string | null }>(),
    storyOverview(env.DB).catch(() => null),
    recentCircles().catch(() => null),
  ]);
  const openVotes = vote?.count ?? 0;
  const enrolling = story?.phase === "enrollment";

  return (
    <>
    {groups && groups.length > 0 && (
      <section aria-labelledby="recent-title" className="praca-panel mt-6 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="recent-title" className="font-serif text-3xl">Conversas recentes</h2>
          <a href="/conexoes?view=circles" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Todos os círculos</a>
        </div>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-no-translate translate="no">
          {groups.map((group) => (
            <li key={group.id} className="min-w-0">
              <a href={`/circulos/${group.id}?tab=chat#conversa`} className="flex h-full items-center gap-3 rounded-xl bg-[#e7eee5] p-4 text-[#244e35] hover:bg-[#dae7da]">
                <span aria-hidden="true" className="text-2xl">{group.emblem}</span>
                <span className="min-w-0 flex-1"><strong className="block break-words">{group.name}</strong>
                  <span className="text-xs">{messageDate(group.stamp)}</span></span>
                <span aria-hidden="true">→</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    )}
    {groups === null && <a className="praca-action mt-4" data-tone="outline" href="/conexoes?view=circles">Ver conversas nos círculos</a>}
    <aside
      aria-labelledby="mural-notices-title"
      className="praca-panel mt-6 bg-[#eeeee0] px-5 py-5 sm:px-7"
    >
      <h2
        id="mural-notices-title"
        className="text-xs font-semibold uppercase tracking-[0.18em] text-[#52614c]"
      >
        Na Praça agora
      </h2>
      <div className="mt-4 grid gap-5 md:grid-cols-3">
        <div>
          <h3 className="font-serif text-xl">Animais e natureza</h3>
          <p className="mt-1 text-sm leading-6">
            {openVotes && vote?.deadline
              ? `${openVotes} ${openVotes === 1 ? "proposta aberta" : "propostas abertas"}. Próximo fechamento em ${pracaDeadline(vote.deadline)} (Brasília).`
              : `Nenhuma proposta em votação agora. O ciclo fecha em ${pracaDeadline(commonCalendar(now).closesAt)} (Brasília).`}
          </p>
          <a
            className="mt-2 inline-block text-sm font-semibold underline underline-offset-4"
            href="/espaco-comum"
          >
            Ir ao Espaço Comum →
          </a>
        </div>
        <div>
          <h3 className="font-serif text-xl">Créditos de papel</h3>
          <p className="mt-1 text-sm leading-6">
            Quem fica em primeiro no placar de pessoas da semana encerrada renova os créditos para
            gerar papel.
          </p>
          <a
            className="mt-2 inline-block text-sm font-semibold underline underline-offset-4"
            href="/placar"
          >
            Ver o placar de atividades →
          </a>
        </div>
        <div>
          <h3 className="font-serif text-xl">
            Histórias da Praça{story?.first ? " · I turma" : ""}
          </h3>
          <p className="mt-1 text-sm leading-6">
            A feira ficou sem água. Resolva o problema em grupo, com seu papel da Praça.{" "}
            {enrolling && story
              ? `Inscrições até ${pracaDeadline(story.deadline)} (Brasília).`
              : story?.phase === "playing"
                ? "A turma está jogando."
                : "Acompanhe a próxima abertura."}
          </p>
          <a
            className="mt-2 inline-block text-sm font-semibold underline underline-offset-4"
            href="/jogar/historias"
          >
            {enrolling ? "Conhecer a turma e participar" : "Ver Histórias da Praça"} →
          </a>
        </div>
      </div>
    </aside>
    </>
  );
}
