import {
    inserirUrl,
    buscarPorCodigo,
    registrarAcesso,
    listarUrls
} from "./banco";

import { gerarCodigo, urlValida } from "./util";
import type { RespostaErro } from "./tipos";

function json(dados: unknown, status = 200): Response {
    return new Response(JSON.stringify(dados, null, 2), {
        status,
        headers: { "Content-Type": "application/json; charset=utf-8" },
    });
}

function erro(mensagem: string, status: number): Response {
    const resp: RespostaErro = { erro: mensagem };
    return json(resp, status);
}

function validarCodigo(codigo: string) {
    return /^[A-Za-z0-9]{4,10}$/.test(codigo);
}

const servidor = Bun.serve({
    port: Bun.env.PORTA,

    async fetch(req: Request): Promise<Response> {
        const url = new URL(req.url);
        const caminho = url.pathname;
        const metodo = req.method;

        if (metodo === "POST" && caminho === "/api/encurtar") {
            const corpo = await req.json() as {
                urlOriginal?: string;
                codigo?: string;
                expiraEm?: string;
            };

            if (!corpo.urlOriginal || !urlValida(corpo.urlOriginal)) {
                return erro("URL inválida. Forneça http:// ou https://", 400);
            }

            let expira: string;

            if (corpo.expiraEm) {
                const data = new Date(corpo.expiraEm);

                if (isNaN(data.getTime())) {
                    return erro("Data de expiração inválida", 400);
                }

                expira = data.toISOString();
            } else {
                expira = new Date(Date.now() + 2 * 60 * 1000).toISOString();
            }

            let codigoFinal: string;

            if (corpo.codigo) {
                if (!validarCodigo(corpo.codigo)) {
                    return erro("Código inválido (4–10 letras/números)", 400);
                }

                if (buscarPorCodigo(corpo.codigo)) {
                    return erro("Código já existe", 409);
                }

                codigoFinal = corpo.codigo;
            } else {
                do {
                    codigoFinal = gerarCodigo();
                } while (buscarPorCodigo(codigoFinal));
            }

            const registro = inserirUrl(
                codigoFinal,
                corpo.urlOriginal,
                new Date(expira)
            );

            return json(registro, 201);
        }

        if (metodo === "GET" && caminho === "/api/urls") {
            return json(listarUrls());
        }

        if (metodo === "GET" && caminho.startsWith("/stats/")) {
            const codigo: string = caminho.split("/")[2] || '';

            const registro = buscarPorCodigo(codigo);
            if (!registro) return erro("Código não encontrado", 404);

            const html = `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Stats</title>
</head>
<body>
<h1>${codigo}</h1>
<p>${registro.urlOriginal}</p>
<p>Acessos: ${registro.acessos}</p>
<p>Expiração: ${registro.expiraEm}</p>
<img src="https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(registro.urlOriginal)}&size=150x150">
</body>
</html>`;

            return new Response(html, {
                headers: { "Content-Type": "text/html; charset=utf-8" }
            });
        }

        if (metodo === "GET" && /^\/[A-Za-z0-9]{4,10}$/.test(caminho)) {
            const codigo = caminho.slice(1);
            const registro = buscarPorCodigo(codigo);

            if (!registro) return erro("Código não encontrado", 404);

            if (registro.expiraEm && new Date(registro.expiraEm) < new Date()) {
                return new Response("Link expirado", { status: 410 });
            }

            registrarAcesso(codigo);
            return Response.redirect(registro.urlOriginal, 302);
        }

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