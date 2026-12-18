api/login.js
import crypto from "crypto";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ erro: "Método não permitido" });
  }

  const usuario = process.env.ADMIN_USER;
  const senha = process.env.ADMIN_PASSWORD;
  const segredo = process.env.SESSION_SECRET;

  if (!usuario || !senha || !segredo) {
    return res.status(500).json({ erro: "Configuração do administrador incompleta" });
  }

  const { login, password } = req.body || {};

  if (login !== usuario || password !== senha) {
    return res.status(401).json({ erro: "Usuário ou senha incorretos" });
  }

  const dados = Buffer.from(
    JSON.stringify({ exp: Date.now() + 8 * 60 * 60 * 1000 })
  ).toString("base64url");

  const assinatura = crypto
    .createHmac("sha256", segredo)
    .update(dados)
    .digest("base64url");

  res.setHeader(
    "Set-Cookie",
    `sessao=${dados}.${assinatura}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800`
  );

  return res.status(200).json({ ok: true });
}




                                                                                                                                                                                               
