class Ciudad {
    constructor(nombre, pais, gentilicio) {
        this.nombre = nombre;
        this.pais = pais;
        this.gentilicio = gentilicio;
        this.poblacion = null;
        this.coordenadas = null;
    }

    rellenarAtributos() {
        this.poblacion = 4626;
        this.coordenadas = { latitud: 37.9100, longitud: -6.8200 };
    }

    getCiudad() {
        return this.nombre;
    }

    getPais() {
        return this.pais;
    }

    getInformacionSecundaria() {
        return "<ul>" +
            "<li>Gentilicio: " + this.gentilicio + "</li>" +
            "<li>Población: " + this.poblacion + " habitantes</li>" +
            "</ul>";
    }

    escribeCoordenadas() {
        const parrafo = document.createElement("p");
        parrafo.textContent = "Coordenadas: latitud " + this.coordenadas.latitud +
            "°, longitud " + this.coordenadas.longitud + "°";
        document.querySelector("main > section").appendChild(parrafo);
    }

    getMeteorologia() {
        $.ajax({
            dataType: "xml",
            url: "https://api.openweathermap.org/data/2.5/weather",
            data: {
                lat: this.coordenadas.latitud,
                lon: this.coordenadas.longitud,
                mode: "xml",
                units: "metric",
                lang: "es",
                appid: "0d60622c4887a8bb71ca4b0f183978b9"
            },
            method: "GET",
            success: this.procesarXML.bind(this),
            error: function () {
                $("main").append($("<p>").text("No se ha podido obtener la información meteorológica."));
            }
        });
    }

    procesarXML(datos) {
        const xml = $(datos);
        const hora = function (valor) {
            return new Date(valor + "Z").toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
        };

        const tiempo = {
            temperatura: xml.find("temperature").attr("value") + " °C",
            sensacion: xml.find("feels_like").attr("value") + " °C",
            humedad: xml.find("humidity").attr("value") + " %",
            presion: xml.find("pressure").attr("value") + " hPa",
            velocidadViento: xml.find("wind > speed").attr("value") + " m/s",
            direccionViento: xml.find("wind > direction").attr("value") + "° (" +
                xml.find("wind > direction").attr("code") + ")",
            salidaSol: hora(xml.find("sun").attr("rise")),
            puestaSol: hora(xml.find("sun").attr("set")),
            icono: xml.find("weather").attr("icon"),
            descripcion: xml.find("weather").attr("value")
        };

        this.mostrarMeteorologia(tiempo);
    }

    mostrarMeteorologia(tiempo) {
        const hoy = new Date().toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" });

        const seccion = $("<section>");
        seccion.append($("<h3>").text("El tiempo meteorológico hoy (" + hoy + ")"));
        seccion.append($("<img>").attr({
            src: "https://openweathermap.org/img/wn/" + tiempo.icono + "@2x.png",
            alt: tiempo.descripcion,
            width: "100",
            height: "100"
        }));

        const lista = $("<ul>");
        lista.append($("<li>").text("Temperatura: " + tiempo.temperatura));
        lista.append($("<li>").text("Sensación térmica: " + tiempo.sensacion));
        lista.append($("<li>").text("Humedad: " + tiempo.humedad));
        lista.append($("<li>").text("Presión atmosférica: " + tiempo.presion));
        lista.append($("<li>").text("Velocidad del viento: " + tiempo.velocidadViento));
        lista.append($("<li>").text("Dirección del viento: " + tiempo.direccionViento));
        lista.append($("<li>").text("Salida del sol: " + tiempo.salidaSol));
        lista.append($("<li>").text("Puesta del sol: " + tiempo.puestaSol));
        seccion.append(lista);

        $("main").append(seccion);
    }
}

const ciudad = new Ciudad("Cortegana", "España", "corteganés");
ciudad.rellenarAtributos();

const seccion = document.createElement("section");

const titulo = document.createElement("h3");
titulo.textContent = ciudad.getCiudad() + ", " + ciudad.getPais();
seccion.appendChild(titulo);

seccion.insertAdjacentHTML("beforeend", ciudad.getInformacionSecundaria());

document.querySelector("main > h2").insertAdjacentElement("afterend", seccion);

ciudad.escribeCoordenadas();

ciudad.getMeteorologia();
