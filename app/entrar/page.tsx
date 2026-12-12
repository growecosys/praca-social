export const metadata = {
  title: "Entrar ou criar conta — Praça",
  robots: { index: false, follow: false },
};
import { redirect } from "next/navigation";
import { getPracaUser } from "../../lib/praca-auth";
import Entry from "./entry";
export const dynamic = "force-dynamic";
// Only local destinations enumerated here may replace the default Mural after login.
function destinationFor(value: unknown) {
  if (value === "escrever") return { href: "/escrever", action: "escrever no Mural" };
  if (value === "circulos") return { href: "/conexoes?view=circles", action: "ver seus círculos" };
  if (value === "conexoes") return { href: "/conexoes", action: "ver suas conexões" };
  if (typeof value !== "string") return;
  const match = /^(grupo|conversa)-([1-9][0-9]{0,15})$/.exec(value);
  if (!match || !Number.isSafeInteger(Number(match[2]))) return;
  const circle = `/circulos/${match[2]}`;
  return match[1] === "conversa"
    ? { href: circle + "?tab=chat#conversa", action: "voltar à conversa" }
    : { href: circle, action: "abrir o círculo" };
}

export default async function EnterPage({
  searchParams,
}: {
  searchParams: Promise<{ modo?: string; trocar?: string; voltar?: string }>;
}) {
  const query = await searchParams,
    user = await getPracaUser();
  const destination = destinationFor(query.voltar);
  if (user && query.trocar !== "1") redirect(user.profileComplete ? (destination?.href ?? "/mural") : "/perfil/concluir");
  return <Entry destination={destination} initialMode={query.modo === "login" ? "login" : "register"} />;
}
