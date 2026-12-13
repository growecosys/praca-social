import CircleChat from "../../../components/circle-chat";
import CircleWork from "../../../components/circle-work";
import { and, desc, eq, isNull } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import SiteHeader from "../../../components/site-header";
import CircleControls, { CircleTaskAction } from "../../../components/circle-controls";
import { getDb } from "../../../db";
import { circles, circleMembers, circleEntries, users, activityEvents } from "../../../db/schema";
import { getPracaUser } from "../../../lib/praca-auth";
import { connectedPeople } from "../../../lib/connections";
export const dynamic = "force-dynamic";
const labels: Record<string, string> = {
  gathering: "Reunindo gente",
  active: "Em ação",
  completed: "Missão cumprida",
  interrupted: "Interrompido",
  archived: "Arquivado",
  help: "Ajudar alguém",
  solve: "Resolver um problema",
  make: "Fazer algo acontecer",
  available: "Disponível",
  progress: "Em andamento",
  done: "Feito",
};
const eventLabels: Record<string, string> = {
  created: "Círculo criado",
  restored: "Círculo restaurado",
  deleted: "Círculo excluído",
  chat: "Conversa alterada",
  entry: "Contribuição registrada",
  task: "Tarefa atualizada",
  edit: "Missão editada",
  status: "Estado alterado",
  invite: "Convite enviado",
  accept: "Convite aceito",
  decline: "Convite recusado",
  approve: "Pedido aceito",
  remove: "Participante removido",
  transfer: "Responsabilidade transferida",
  leave: "Saída de participante",
  request: "Pedido de participação",
  work_cycle: "Ciclo criado",
  work_cycle_status: "Estado do ciclo alterado",
  work_proposal: "Proposta registrada",
  work_edit_proposal: "Proposta editada",
  work_approve: "Proposta aprovada",
  work_agree: "Trabalho confirmado",
  work_deliver: "Entrega registrada",
  work_accept: "Entrega aceita",
  work_return_delivery: "Ajustes solicitados",
  work_cancel: "Acordo cancelado",
  work_fund: "Recurso previsto registrado",
  work_confirm_fund: "Recurso confirmado",
  work_edit_fund: "Recurso corrigido",
  work_payment: "Pagamento registrado",
  work_void_payment: "Registro de pagamento estornado",
  work_reassign: "Responsáveis reatribuídos",
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getPracaUser();
  const id = Number((await params).id),
    db = getDb();
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  if (!user) {
    const target = (await searchParams).tab === "chat" ? "conversa" : "grupo";
    redirect(`/entrar?modo=login&voltar=${target}-${id}`);
  }
  const circle = (await db.select().from(circles).where(eq(circles.id, id)))[0];
  if (!circle) notFound();
  const owner = circle.ownerId === user.id;
  if (circle.deletedAt && !owner) notFound();
  const members = await db
    .select({
      userId: circleMembers.userId,
      status: circleMembers.status,
      name: users.displayName,
      username: users.username,
    })
    .from(circleMembers)
    .innerJoin(users, eq(users.id, circleMembers.userId))
    .where(and(eq(circleMembers.circleId, id), isNull(users.deletedAt)));
  const active = members.some((m) => m.userId === user.id && m.status === "active"),
    invited = members.some((m) => m.userId === user.id && m.status === "invited");
  if (circle.visibility === "private" && !active && !invited) notFound();
  const tabs = [
    ["mission", "Missão"],
    ...(active
      ? [
          ["chat", "Conversa"],
          ["contributions", "Contribuições"],
          ["agreements", "Acordos"],
          ["resources", "Recursos"],
          ["people", "Pessoas"],
          ...(owner ? [["settings", "Gestão"]] : []),
        ]
      : []),
  ];
  const query = await searchParams,
    tab = tabs.some(([key]) => key === query.tab) ? query.tab! : "mission";
  const entries =
    active && tab === "contributions"
      ? await db
          .select()
          .from(circleEntries)
          .where(eq(circleEntries.circleId, id))
          .orderBy(desc(circleEntries.createdAt))
      : [];
  const events =
    active && tab === "mission"
      ? await db
          .select()
          .from(activityEvents)
          .where(
            and(eq(activityEvents.entityType, "circle"), eq(activityEvents.entityId, String(id))),
          )
          .orderBy(desc(activityEvents.createdAt))
          .limit(100)
      : [];
  const people = active || owner ? await connectedPeople(user.id) : [];
  return (
    <main className="min-h-screen bg-[#f5f1e8] text-[#14261b]">
      <SiteHeader active="conexoes" />
      <section
        id="conteudo-principal"
        tabIndex={-1}
        className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-8"
      >
        <a
          href="/conexoes?view=circles"
          className="inline-flex min-h-11 items-center text-sm underline"
        >
          ← Círculos
        </a>
        <header className="border-b-2 border-[#14261b] pb-7">
          <div className="flex items-start gap-4">
            <span className="text-5xl sm:text-6xl">{circle.emblem}</span>
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wider">
                {labels[circle.kind]} · {circle.deletedAt ? "Excluído" : labels[circle.status]} ·{" "}
                {circle.visibility === "private" ? "Reservado" : "Público"}
              </p>
              <h1 className="mt-3 break-words font-serif text-4xl sm:text-6xl">{circle.name}</h1>
              <p className="mt-3 text-sm text-[#667064]">
                Organização provisória com ambições permanentes.
              </p>
            </div>
          </div>
        </header>
        {circle.deletedAt ? (
          <CircleControls circle={circle} userId={user.id} />
        ) : (
          <>
            {active && (
              <nav
                aria-label="Abas do círculo"
                className="flex flex-wrap gap-2 border-b border-[#c8c0b1] pb-4"
              >
                {tabs.map(([key, label]) => (
                  <a
                    key={key}
                    href={`/circulos/${id}?tab=${key}`}
                    aria-current={tab === key ? "page" : undefined}
                    className={`inline-flex min-h-11 items-center border px-4 py-2 text-sm font-semibold ${tab === key ? "border-[#244e35] bg-[#244e35] text-white" : "border-[#c8c0b1]"}`}
                  >
                    {label}
                  </a>
                ))}
              </nav>
            )}
            <div key={tab} id="circle-panel" className="space-y-8">
              {tab === "mission" && (
                <>
                  <section>
                    <h2 className="font-serif text-3xl">A missão</h2>
                    <p className="mt-4 whitespace-pre-wrap break-words leading-7">
                      {circle.mission}
                    </p>
                    <h3 className="mt-6 font-semibold">Conseguimos quando:</h3>
                    <p className="mt-2 whitespace-pre-wrap break-words leading-7">
                      {circle.success}
                    </p>
                  </section>
                  <section>
                    <h2 className="font-serif text-2xl">Quem está metido nisso</h2>
                    <div className="mt-5 flex flex-wrap gap-5">
                      {members
                        .filter((m) => m.status === "active")
                        .map((m) => (
                          <a
                            key={m.userId}
                            href={`/u/${m.username}`}
                            className="w-24 break-words text-center text-sm"
                          >
                            <img
                              src={`/avatar/${m.userId}`}
                              alt=""
                              className="mx-auto mb-2 size-16 rounded-full object-cover"
                            />
                            {m.name}
                            {m.userId === circle.ownerId && (
                              <small className="mt-1 block">Responsável pelo círculo</small>
                            )}
                          </a>
                        ))}
                    </div>
                  </section>
                  <CircleControls circle={circle} userId={user.id} members={members} />
                  {active && (
                    <details className="border p-4">
                      <summary className="cursor-pointer py-2">
                        Histórico do círculo · {events.length} registros recentes
                      </summary>
                      {events.map((e) => (
                        <p key={e.id} className="mt-3 break-words text-xs">
                          {e.createdAt} ·{" "}
                          {eventLabels[e.action.replace(/^circle_/, "")] || "Registro atualizado"} ·{" "}
                          {members.find((m) => m.userId === e.userId)?.name || "Ex-participante"}
                        </p>
                      ))}
                    </details>
                  )}
                </>
              )}
              {active && tab === "chat" && (
                <>
                  <CircleControls circle={circle} userId={user.id} mode="chat" members={members} />
                  <CircleChat
                    circleId={id}
                    userId={user.id}
                    initiallyEnabled={circle.chatEnabled}
                    initiallyReadOnly={!circle.chatEnabled || circle.status === "archived"}
                  />
                </>
              )}
              {active && (tab === "agreements" || tab === "resources") && (
                <CircleWork
                  circleId={id}
                  userId={user.id}
                  owner={owner}
                  members={members}
                  view={tab}
                  readOnly={circle.status === "archived"}
                />
              )}
              {active && tab === "people" && (
                <>
                  <h2 className="font-serif text-3xl">Pessoas e convites</h2>
                  <CircleControls
                    circle={circle}
                    userId={user.id}
                    mode="people"
                    members={members}
                    people={people}
                  />
                </>
              )}
              {active && tab === "settings" && owner && (
                <CircleControls
                  circle={circle}
                  userId={user.id}
                  mode="settings"
                  members={members}
                />
              )}
              {active && tab === "contributions" && (
                <>
                  <CircleControls
                    circle={circle}
                    userId={user.id}
                    mode="contributions"
                    members={members}
                  />
                  {[
                    ["task", "Quadro de ação"],
                    ["update", "Boletim do círculo"],
                    ["result", "Resultados e evidências"],
                  ].map(([kind, title]) => (
                    <section key={kind}>
                      <h2 className="font-serif text-3xl">{title}</h2>
                      {entries
                        .filter((e) => e.kind === kind)
                        .map((e) => (
                          <article key={e.id} className="mt-4 border-b border-[#c8c0b1] py-4">
                            <p className="whitespace-pre-wrap break-words">{e.body}</p>
                            <p className="mt-2 text-xs">
                              {members.find((m) => m.userId === e.authorId)?.name ||
                                "Ex-participante"}{" "}
                              · {e.createdAt}
                              {kind === "task" &&
                                ` · ${labels[e.status]} · ${members.find((m) => m.userId === e.assigneeId)?.name || "Sem responsável"}`}
                            </p>
                            {kind === "task" &&
                              !["archived", "completed", "interrupted"].includes(circle.status) && (
                                <CircleTaskAction
                                  circleId={id}
                                  entryId={e.id}
                                  assigned={e.assigneeId}
                                  status={e.status}
                                  userId={user.id}
                                />
                              )}
                          </article>
                        ))}
                      {!entries.some((e) => e.kind === kind) && (
                        <p className="mt-4 text-sm text-[#667064]">Ainda sem registros.</p>
                      )}
                    </section>
                  ))}
                </>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
