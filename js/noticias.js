class Noticias {
    constructor(busqueda) {
        this.busqueda = busqueda;
        this.url = "https://api.thenewsapi.com/v1/news/all";
        this.apiKey = "5D8xUnzIrLqaPLKRbB7P1lRq4NtqZ0aLvTgTXw3L";
    }

    async buscar() {
        const parametros = "?api_token=" + this.apiKey +
            "&search=" + encodeURIComponent(this.busqueda) +
            "&language=es&sort=published_at";
        try {
            const respuesta = await fetch(this.url + parametros);
            if (!respuesta.ok) {
                throw new Error("Error " + respuesta.status);
            }
            const datos = await respuesta.json();
            this.procesarInformacion(datos);
        } catch (error) {
            this.mostrarError();
        }
    }

    procesarInformacion(datos) {
        const seccion = $("<section>");
        seccion.append($("<h3>").text("Noticias"));

        if (datos.data.length === 0) {
            seccion.append($("<p>").text("No se han encontrado noticias."));
        }

        datos.data.forEach(noticia => {
            const articulo = $("<article>");
            articulo.append($("<h4>").text(noticia.title));
            articulo.append($("<p>").text(noticia.description !== "" ? noticia.description : noticia.snippet));
            articulo.append($("<p>").append($("<a>").attr("href", noticia.url).text("Fuente: " + noticia.source)));
            seccion.append(articulo);
        });

        $("main").append(seccion);
    }

    mostrarError() {
        const seccion = $("<section>");
        seccion.append($("<h3>").text("Noticias"));
        seccion.append($("<p>").text("No se han podido cargar las noticias."));
        $("main").append(seccion);
    }
}

const noticias = new Noticias("Vuelta | \"Lotto Intermarché\"");
noticias.buscar();
