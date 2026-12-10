class Buscador {
    constructor() {
        this.lupa = document.querySelector("search label img");
        this.entrada = document.querySelector("search input");

        this.lupa.addEventListener("click", this.buscar.bind(this));
        this.entrada.addEventListener("keypress", function (evento) {
            if (evento.key === "Enter") {
                this.buscar();
            }
        }.bind(this));
    }

    buscar() {
        this.limpiar_busqueda();

        const resultados = [];
        const texto = this.entrada.value.trim();

        if (texto === "") {
            return;
        }

        const escapado = texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regexp = new RegExp(escapado, "gi");

        const nodos = document.createTreeWalker(document.querySelector("body"), NodeFilter.SHOW_TEXT);
        let nodo = nodos.nextNode();

        while (nodo !== null) {
            regexp.lastIndex = 0;
            if (regexp.test(nodo.textContent)) {
                resultados.push(nodo);
            }
            nodo = nodos.nextNode();
        }

        resultados.forEach(n => {
            const fragmento = document.createDocumentFragment();
            const contenido = n.textContent;
            let inicio = 0;

            for (const coincidencia of contenido.matchAll(regexp)) {
                fragmento.appendChild(document.createTextNode(contenido.slice(inicio, coincidencia.index)));
                const marca = document.createElement("mark");
                marca.textContent = coincidencia[0];
                fragmento.appendChild(marca);
                inicio = coincidencia.index + coincidencia[0].length;
            }
            fragmento.appendChild(document.createTextNode(contenido.slice(inicio)));

            n.replaceWith(fragmento);
        });
    }

    limpiar_busqueda() {
        document.querySelectorAll("mark").forEach(marca => {
            marca.replaceWith(document.createTextNode(marca.textContent));
        });
        document.querySelector("body").normalize();
    }
}

const buscador = new Buscador();
