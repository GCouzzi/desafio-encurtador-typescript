import {
    inserirUrl, buscarPorCodigo, registrarAcesso, listarUrls
} from "./banco";
import { gerarCodigo, urlValida } from "./util";

import type { RespostaErro } from "./tipos";

function json(dados: unknown, status: number = 200): Response {
    return new Response(JSON.stringify(dados, null, 2), {
        status,
        headers: { "Content-Type": "application/json; charset=utf-8" },
    });
}
function erro(mensagem: string, status: number): Response {
    const resp: RespostaErro = { erro: mensagem };
    return json(resp, status);
}

const servidor = Bun.serve({
    port: 3000,
    async fetch(req: Request): Promise<Response> {
        const url = new URL(req.url);
        const caminho = url.pathname;
        const metodo = req.method;

        // POST /api/encurtar -> cria nova URL curta
        if (metodo === "POST" && caminho === "/api/encurtar") {
            const corpo = await req.json() as { urlOriginal?: string, codigo?: string };
            if (!corpo.urlOriginal || !urlValida(corpo.urlOriginal)) {
                return erro("URL inválida. Forneça http:// ou https://", 400);
            }

            let codigoFinal: string;

            if (corpo.codigo) {
                if (!validarCodigo(corpo.codigo)) {
                    return erro("Código inválido (4–10 letras/números)", 400);
                }

                const existe = buscarPorCodigo(corpo.codigo);
                if (existe) {
                    return erro("Código já existe", 409);
                }

                codigoFinal = corpo.codigo;
            } else {
                do {
                    codigoFinal = gerarCodigo();
                } while (buscarPorCodigo(codigoFinal));
            }

            const registro = inserirUrl(codigoFinal, corpo.urlOriginal);
            return json(registro, 201);
        }
        // GET /api/urls -> lista todas
        if (metodo === "GET" && caminho === "/api/urls") {
            return json(listarUrls());
        }
        if (metodo === "GET" && caminho.startsWith("/stats/")) {
            const codigo = caminho.split("/")[2];

            if (!codigo) {
                return erro("Código não informado", 400);
            }

            const registro = buscarPorCodigo(codigo);

            if (!registro) {
                return erro("Código não encontrado", 404);
            }

            const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Stats - ${codigo}</title>
    <style>
        body { font-family: Arial; padding: 20px; }
        .box { padding: 10px; border: 1px solid #ddd; margin-bottom: 10px; }
        img { margin-top: 10px; }
    </style>
</head>
<body>

    <h1>📊 Estatísticas da URL</h1>

    <div class="box">
        <strong>Código:</strong> ${codigo}
    </div>

    <div class="box">
        <strong>URL original:</strong> 
        <a href="${registro.urlOriginal}" target="_blank">
            ${registro.urlOriginal}
        </a>
    </div>

    <div class="box">
        <strong>Acessos:</strong> ${registro.acessos}
    </div>

    <div class="box">
        <strong>QR Code:</strong><br>
        <img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
                registro.urlOriginal
            )}" />
    </div>

</body>
</html>
`;

            return new Response(html, {
                headers: {
                    "Content-Type": "text/html; charset=utf-8"
                }
            });
        }
        // GET /:codigo -> redireciona
        if (metodo === "GET" && /^\/[A-Za-z0-9]{4,10}$/.test(caminho)) {
            const codigo = caminho.slice(1);
            const registro = buscarPorCodigo(codigo);
            if (!registro) return erro("Código não encontrado", 404);
            registrarAcesso(codigo);
            return Response.redirect(registro.urlOriginal, 302);
        }
        // GET / -> serve o frontend
        if (metodo === "GET" && caminho === "/") {
            return new Response(Bun.file("./public/index.html"));
        }

        if (metodo === "GET" && caminho === "/app.js") {
            return new Response(Bun.file("./public/app.js"));
        }

        if (metodo === "GET" && caminho === "/style.css") {
            return new Response(Bun.file("./public/style.css"));
        }

        return erro("Rota não encontrada", 404);
    },
});
console.log(`■ Servidor pronto em http://localhost:${servidor.port}`);

function validarCodigo(codigo: string) {
    return /^[A-Za-z0-9]{4,10}$/.test(codigo);
}