import assert from "node:assert/strict";
import { setDefaultResultOrder } from "node:dns";
// NextURL canonicalizes IPv4 loopback to localhost. Keep Origin aligned with the browser.
setDefaultResultOrder("ipv4first");
const base="http://localhost:3000";
function call(path, cookie="", payload) {
  return fetch(base+path,{
    redirect:"manual",signal:AbortSignal.timeout(15000),
    headers:{cookie,origin:base,"content-type":"application/json"},
    ...(payload ? {method:"POST",body:JSON.stringify(payload)} : {})
  });
}
async function login(identifier) {
  const response=await call("/api/auth/login","",{identifier,secret:process.env[identifier.toUpperCase()]});
  assert.equal(response.status,200,"Login de teste");
  const token=response.headers.getSetCookie().findLast(c=>/^praca_session=[^;]/.test(c));
  assert.ok(token,"Sessão ausente");
  return token.split(";")[0];
}
const rejected=await fetch(base+"/api/auth/login",{
  method:"POST",redirect:"manual",signal:AbortSignal.timeout(15000),
  headers:{origin:"https://unrelated.invalid","content-type":"application/json"},body:"{}"
});
assert.equal(rejected.status,403,"Cross-origin login must remain blocked");
const guest=await call("/mural");
assert.equal(guest.status,200);
assert.ok(!(await guest.text()).includes("Horta do bairro"),"Grupo privado visível ao visitante");
const a=await login("lia_lab"), b=await login("rui_lab");
const page=await call("/mural",a);
assert.equal(page.status,200);
const html=await page.text();
assert.ok(html.includes("Horta do bairro"),"Atalho de grupo ausente");
const group=html.match(/href="\/circulos\/(\d+)\?tab=chat#conversa"/);
assert.ok(group,"Link da conversa ausente");
const path="/api/circles/"+group[1]+"/chat";
assert.equal((await call(path)).status,401);
const message={clientId:crypto.randomUUID(),body:"Chego às 9h. "+crypto.randomUUID().slice(0,8)};
assert.equal((await call(path,a,message)).status,201);
assert.equal((await call(path,a,message)).status,200);
const data=await (await call(path,b)).json();
assert.equal(data.messages.filter(m=>m.body===message.body).length,1);
console.log("OK · visitante, dois logins, Mural, privacidade, envio, repetição e leitura.");
