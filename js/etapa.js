class Etapa {
    constructor() {
        this.xml = null;
        this.documento = null;
        $("#archivoXML").on("change", this.cargarArchivo.bind(this));
    }

    cargarArchivo(evento) {
        const archivo = evento.target.files[0];
        if (archivo === undefined || !archivo.name.toLowerCase().endsWith(".xml")) {
            return;
        }

        const lector = new FileReader();
        lector.onload = function () {
            this.xml = lector.result;
            this.procesarXML();
        }.bind(this);
        lector.readAsText(archivo);
    }

    procesarXML() {
        this.documento = $($.parseXML(this.xml));

        this.actualizarTitulo();
        this.generarInformacionGeneral();
        this.generarClasificaciones();
        this.generarMultimedia();
        this.generarAltimetria();

        const cargador = new CargadorKML("XML/etapa.kml");
        cargador.leerArchivoKML();

        this.limpiarSelector();
    }

    actualizarTitulo() {
        const etapa = this.documento.find("etapa");
        const salida = this.documento.find("salida > lugar").text();
        const meta = this.documento.find("llegada > lugar").text();
        const fecha = etapa.children("fecha").text();

        $("main > h2").text("Etapa " + etapa.attr("numero") + ": " + salida + " a " + meta + " (" + fecha + ")");
    }

    coordenadas(nodo) {
        return "latitud " + nodo.find("coordenadas > latitud").text() + "°, longitud " +
            nodo.find("coordenadas > coordLongitud").text() + "°, altitud " +
            nodo.find("coordenadas > altitud").text() + " m";
    }

    generarInformacionGeneral() {
        const etapa = this.documento.find("etapa");
        const seccion = $("<section>");
        seccion.append($("<h3>").text("Datos"));

        const lista = $("<ul>");
        lista.append($("<li>").text("Longitud: " + etapa.children("longitud").text() + " " +
            etapa.children("longitud").attr("unidad")));
        lista.append($("<li>").text("Desnivel: " + etapa.children("desnivel").text() + " " +
            etapa.children("desnivel").attr("unidad")));
        lista.append($("<li>").text("Tiempo del ganador: " + etapa.children("tiempoGanador").text()));
        lista.append($("<li>").text("Velocidad media: " + etapa.children("velocidadMedia").text() + " " +
            etapa.children("velocidadMedia").attr("unidad")));
        lista.append($("<li>").text("Salida (" + this.documento.find("salida > lugar").text() + "): " +
            this.coordenadas(this.documento.find("salida"))));
        lista.append($("<li>").text("Meta (" + this.documento.find("llegada > lugar").text() + "): " +
            this.coordenadas(this.documento.find("llegada"))));
        seccion.append(lista);

        seccion.append($("<h4>").text("Referencias"));
        const referencias = $("<ul>");
        this.documento.find("referencias > referencia").each(function () {
            const texto = $(this).text().trim();
            const enlace = texto.match(/https?:\/\/\S+/);
            const elemento = $("<li>");
            if (enlace !== null) {
                elemento.text(texto.replace(enlace[0], "").trim() + " ");
                elemento.append($("<a>").attr({ href: enlace[0], target: "_blank" }).text(enlace[0]));
            } else {
                elemento.text(texto);
            }
            referencias.append(elemento);
        });
        seccion.append(referencias);

        $("main").append(seccion);
    }

    crearClasificacion(titulo, nodos) {
        const elementos = [];
        elementos.push($("<h4>").text(titulo));
        const lista = $("<ol>");
        nodos.each(function () {
            const nodo = $(this);
            let texto = nodo.children("corredor").length > 0
                ? nodo.children("corredor").text() + " (" + nodo.children("equipo").text() + ")"
                : nodo.children("equipo").text();
            if (nodo.children("tiempo").length > 0) {
                texto += " – " + nodo.children("tiempo").text();
            } else if (nodo.children("diferencia").length > 0) {
                texto += " – +" + nodo.children("diferencia").text();
            }
            lista.append($("<li>").text(texto));
        });
        elementos.push(lista);
        return elementos;
    }

    generarClasificaciones() {
        const seccion = $("<section>");
        seccion.append($("<h3>").text("Clasificaciones"));
        seccion.append(this.crearClasificacion("Clasificación de la etapa",
            this.documento.find("clasificacionEtapa > clasificado")));
        seccion.append(this.crearClasificacion("Clasificación general",
            this.documento.find("clasificacionGeneral > clasificado")));
        seccion.append(this.crearClasificacion("Clasificación general por equipos",
            this.documento.find("clasificacionEquipos > equipoClasificado")));
        $("main").append(seccion);
    }

    generarMultimedia() {
        const seccion = $("<section>");
        seccion.append($("<h3>").text("Multimedia"));

        this.documento.find("fotografias > fotografia").each(function (i) {
            seccion.append($("<img>").attr({
                src: $(this).attr("archivo"),
                alt: "Fotografía " + (i + 1) + " de la etapa"
            }));
        });

        this.documento.find("videos > video").each(function () {
            const video = $("<video>").attr({ controls: "controls", preload: "metadata" });
            video.append($("<source>").attr({ src: $(this).attr("archivo"), type: "video/mp4" }));
            video.append($("<p>").text("Tu navegador no puede reproducir este vídeo."));
            seccion.append(video);
        });

        this.documento.find("sonidos > sonido").each(function () {
            const audio = $("<audio>").attr({ controls: "controls", preload: "metadata" });
            audio.append($("<source>").attr({ src: $(this).attr("archivo"), type: "audio/mp4" }));
            audio.append($("<p>").text("Tu navegador no puede reproducir este audio."));
            seccion.append(audio);
        });

        $("main").append(seccion);
    }

    generarAltimetria() {
        const seccion = $("<section>");
        seccion.append($("<h3>").text("Altimetría"));
        seccion.append($("<img>").attr({
            src: "XML/altimetria.svg",
            alt: "Perfil altimétrico de la etapa"
        }));
        $("main").append(seccion);
    }

    limpiarSelector() {
        $("main > label[for=\"archivoXML\"]").remove();
        $("#archivoXML").remove();
    }
}

class CargadorKML {
    constructor(ruta) {
        this.ruta_kml = ruta;
        this.xml = null;
        this.puntos_kml = [];
        this.salida = null;
    }

    async leerArchivoKML() {
        try {
            const respuesta = await fetch(this.ruta_kml);
            if (!respuesta.ok) {
                throw new Error("Error " + respuesta.status);
            }
            this.xml = await respuesta.text();
            this.procesarArchivoKML();
            this.insertarCapaKML();
        } catch (error) {
            $("main").append($("<p>").text("No se ha podido cargar el archivo KML de la etapa."));
        }
    }

    procesarArchivoKML() {
        const documento = new DOMParser().parseFromString(this.xml, "application/xml");
        const aPunto = function (texto) {
            const valores = texto.trim().split(",");
            return [parseFloat(valores[1]), parseFloat(valores[0])];
        };

        this.puntos_kml = [];
        let coordenadas = documento.querySelectorAll("LineString > coordinates");
        if (coordenadas.length === 0) {
            coordenadas = documento.querySelectorAll("Point > coordinates");
        }
        coordenadas.forEach(nodo => {
            nodo.textContent.trim().split(/\s+/).forEach(par => {
                this.puntos_kml.push(aPunto(par));
            });
        });

        this.salida = this.puntos_kml[0];
    }

    insertarCapaKML() {
        $("main").append($("<h3>").text("Mapa dinámico"));
        const contenedor = $("<div>");
        $("main").append(contenedor);

        const mapa = L.map(contenedor[0]).setView(this.salida, 8);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: "&copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>"
        }).addTo(mapa);

        L.marker(this.salida).addTo(mapa).bindPopup("Salida de la etapa");
        L.polyline(this.puntos_kml, { color: "#A50000", weight: 4 }).addTo(mapa);
    }
}

const etapa = new Etapa();
