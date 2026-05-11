const btn = document.getElementById("btn");
const input = document.getElementById("url");
const codigo = document.getElementById("codigo");
const resultado = document.getElementById("resultado");
const tbody = document.querySelector("#tabela tbody");

async function carregarLista() {
    const resp = await fetch("/api/urls");
    const lista = await resp.json();

    tbody.innerHTML = lista.map(u => `
        <tr>
            <td><a href="/${u.codigo}" target="_blank">${u.codigo}</a></td>
            <td>${u.urlOriginal}</td>
            <td>${u.acessos}</td>
        </tr>
    `).join("");
}

btn.addEventListener("click", async () => {
    const payload = {
        urlOriginal: input.value
    };

    if (codigo.value.trim() !== "") {
        payload.codigo = codigo.value.trim();
    }

    const resp = await fetch("/api/encurtar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });

    const dados = await resp.json();

    if (!resp.ok) {
        resultado.innerHTML = `■ ${dados.erro}`;
        return;
    }

    const curta = `${location.origin}/${dados.codigo}`;

    resultado.innerHTML = `
        ■ URL curta: <a href="${curta}" target="_blank">${curta}</a>
    `;

    input.value = "";
    codigo.value = "";

    carregarLista();
});

carregarLista();