import { randomBytes, pbkdf2Sync } from "node:crypto";
import pg from "pg";

const db = new URL(process.env.DATABASE_URL);
if (db.hostname !== "127.0.0.1" || db.pathname !== "/praca_lab" ||
    db.username !== "lab" || db.port !== "5432" || db.search || process.env.DATABASE_URL_UNPOOLED)
  throw Error("Banco fora da homologação");
const client = new pg.Client({ connectionString: db.href });
await client.connect();
try {
  await client.query("BEGIN");
  if ((await client.query("SELECT 1 FROM users LIMIT 1")).rowCount)
    throw Error("O ensaio requer um banco vazio");
  for (const [id, name] of [["lia_lab", "Lia"], ["rui_lab", "Rui"]]) {
    const salt = randomBytes(16).toString("hex");
    const pass = process.env[id.toUpperCase()];
    if (!pass || pass.length < 16) throw Error("Senha de teste ausente");
    const hash = pbkdf2Sync(pass, salt, 100000, 32, "sha256").toString("hex");
    await client.query(
      "INSERT INTO users (id,username,display_name,secret_hash,secret_salt,profile_complete,role_title) VALUES ($1,$1,$2,$3,$4,1,'Participante')",
      [id, name, hash, salt]);
  }
  const {rows:[{id}]} = await client.query(
    "INSERT INTO circles (owner_id,name,mission,success,kind,status,visibility,chat_enabled) VALUES ('lia_lab','Horta do bairro','Organizar o mutirão de sábado','Canteiros prontos','make','active','private',1) RETURNING id");
  await client.query("INSERT INTO circle_members (circle_id,user_id,status) VALUES ($1,'lia_lab','active'),($1,'rui_lab','active')",[id]);
  await client.query("INSERT INTO circle_messages (circle_id,author_id,client_id,body) VALUES ($1,'rui_lab',$2,'Posso levar as mudas. Que horas nos encontramos?')",[id,crypto.randomUUID()]);
  await client.query("INSERT INTO posts (slug,title,author,content,owner_id) VALUES ('mutirao','Uma horta para a vizinhança','Lia','No sábado vamos preparar os canteiros.','lia_lab')");
  await client.query("COMMIT");
} finally {
  await client.end();
}
