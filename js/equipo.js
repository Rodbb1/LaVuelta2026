class Ciclista {
    constructor(nombre, apellidos, dorsal, fechaNacimiento, nacionalidad) {
        this.nombre = nombre;
        this.apellidos = apellidos;
        this.dorsal = dorsal;
        this.fechaNacimiento = fechaNacimiento;
        this.nacionalidad = nacionalidad;
    }

    getNombreCompleto() {
        return this.nombre + " – " + this.apellidos;
    }

    getDorsal() {
        return this.dorsal;
    }

    getInformacionAdicional() {
        return this.fechaNacimiento + ", " + this.nacionalidad;
    }
}

class Equipo {
    constructor(nombre, codigoUCI, pais) {
        this.nombre = nombre;
        this.codigoUCI = codigoUCI;
        this.pais = pais;
        this.director = null;
        this.categoria = null;
        this.paginaWeb = null;
        this.alineacion = [];
    }

    rellenarAtributos() {
        this.director = "Mario Aerts";
        this.categoria = "UCI WorldTeam";
        this.paginaWeb = "https://www.lavuelta.es/es/equipo/LOI/lotto-intermarche";
    }

    datosBasicos() {
        return this.nombre + " (" + this.codigoUCI + ")";
    }

    getPais() {
        return this.pais;
    }

    getInformacionSecundaria() {
        return "<ul>" +
            "<li>Director: " + this.director + "</li>" +
            "<li>Categoría: " + this.categoria + "</li>" +
            "</ul>";
    }

    getPaginaWeb() {
        const parrafo = document.createElement("p");
        const enlace = document.createElement("a");
        enlace.href = this.paginaWeb;
        enlace.textContent = "Ficha oficial del equipo en La Vuelta";
        parrafo.appendChild(enlace);
        document.querySelector("main > section").appendChild(parrafo);
    }

    async leerEquipo() {
        const respuesta = await fetch("js/recursos/lavuelta.json");
        const datos = await respuesta.json();
        const datosEquipo = datos.equipos.find(e => e.codigo_uci === this.codigoUCI);
        this.alinearCiclistas(datosEquipo.corredores);
    }

    alinearCiclistas(corredores) {
        this.alineacion = [];
        corredores.forEach(c => {
            this.alineacion.push(new Ciclista(c.nombre, c.apellidos, c.dorsal,
                c.fecha_nacimiento, c.nacionalidad));
        });
    }

    mostrarAlineacion() {
        const seccion = document.querySelector("main > section:last-of-type");
        const ordenados = [...this.alineacion].sort((a, b) => a.getDorsal() - b.getDorsal());

        ordenados.forEach(ciclista => {
            const articulo = "<article>" +
                "<h4>" + ciclista.getNombreCompleto() + "</h4>" +
                "<img src=\"multimedia/ciclista.png\" width=\"128\" height=\"128\" alt=\"Icono genérico de un ciclista\" />" +
                "<p>Dorsal " + ciclista.getDorsal() + "</p>" +
                "<p>" + ciclista.getInformacionAdicional() + "</p>" +
                "</article>";
            seccion.insertAdjacentHTML("beforeend", articulo);
        });
    }
}

const equipo = new Equipo("Lotto-Intermarché", "LOI", "Bélgica");
equipo.rellenarAtributos();

const seccionEquipo = document.createElement("section");

const tituloEquipo = document.createElement("h3");
tituloEquipo.textContent = equipo.datosBasicos() + ", " + equipo.getPais();
seccionEquipo.appendChild(tituloEquipo);

seccionEquipo.insertAdjacentHTML("beforeend", equipo.getInformacionSecundaria());

document.querySelector("main > h2").insertAdjacentElement("afterend", seccionEquipo);

equipo.getPaginaWeb();

equipo.leerEquipo().then(() => equipo.mostrarAlineacion());
