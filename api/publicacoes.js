
import crypto from "crypto";
import { neon } from "@neondatabase/serverless";

function administrador(req) {
  const segredo = process.env.SESSION_SECRET;
  if (!segredo) return false;

  const cookies = req.headers.cookie || "";
  const sessao = cookies
    .split(";")
    .map(c => c.trim())
    .find(c => c.startsWith("sessao="));

  if (!sessao) return false;

  const token = sessao.substring(7);
  const partes = token.split(".");
  if (partes.length !== 2) return false;

  const [dados, assinatura] = partes;

  const esperada = crypto
    .createHmac("sha256", segredo)
    .update(dados)
    .digest("base64url");

  const a = Buffer.from(assinatura);
  const b = Buffer.from(esperada);

  if (a.length !== b.length) return false;
  if (!crypto.timingSafeEqual(a, b)) return false;

  try {
    const conteudo = JSON.parse(
      Buffer.from(dados, "base64url").toString()
    );
    return conteudo.exp > Date.now();
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  try {
    if (!process.env.DATABASE_URL) {
      return res.status(500).json({ erro: "Banco não configurado" });
    }

    const sql = neon(process.env.DATABASE_URL);

    if (req.method === "GET") {
      const publicacoes = await sql`
        SELECT * FROM public.publicacoes
        ORDER BY criado_em DESC
      `;
      return res.status(200).json({ publicacoes });
    }

    if (!administrador(req)) {
      return res.status(401).json({ erro: "Acesso não autorizado" });
    }

    const { id, tipo, titulo, texto, url_midia, url_imagem } =
      req.body || {};

    if (req.method === "POST") {
      if (!tipo || !titulo) {
        return res.status(400).json({ erro: "Informe tipo e título" });
      }

      const resultado = await sql`
        INSERT INTO public.publicacoes
          (tipo, titulo, texto, url_midia, url_imagem)
        VALUES
          (${tipo}, ${titulo}, ${texto || ""}, ${url_midia || ""}, ${url_imagem || ""})
        RETURNING *
      `;

      return res.status(201).json({ publicacao: resultado[0] });
    }

    if (req.method === "PUT") {
      if (!id || !tipo || !titulo) {
        return res.status(400).json({ erro: "Dados incompletos" });
      }

      const resultado = await sql`
        UPDATE public.publicacoes
        SET tipo = ${tipo},
            titulo = ${titulo},
            texto = ${texto || ""},
            url_midia = ${url_midia || ""},
            url_imagem = ${url_imagem || ""},
            atualizado_em = NOW()
        WHERE id = ${id}
        RETURNING *
      `;

      return res.status(200).json({ publicacao: resultado[0] || null });
    }

    if (req.method === "DELETE") {
      if (!id) {
        return res.status(400).json({ erro: "Informe o ID" });
      }

      await sql`
        DELETE FROM public.publicacoes WHERE id = ${id}
      `;

      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ erro: "Método não permitido" });

 } catch (erro) {
  console.error("ERRO NAS PUBLICAÇÕES:", erro);
  return res.status(500).json({
    erro: "Erro ao acessar as publicações",
    detalhe: erro.message
  });
}
}
