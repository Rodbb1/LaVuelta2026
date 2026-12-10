class Formulario {
    constructor() {
        this.puntuacion = 0;
        this.dureza = null;
        this.descripcion = null;
        this.usuario = null;

        this.correctas = {
            numeroEtapa: 16,
            fechaEtapa: "2026-09-08",
            salidaEtapa: "cortegana",
            llegadaEtapa: "la-rabida",
            tipoEtapa: "media_montana",
            hitos: ["sprint_bonificado", "sprint_intermedio"],
            longitudEtapa: 181.1,
            desnivelEtapa: 2256
        };

        const boton = document.querySelector("form button[type=\"submit\"]");
        boton.addEventListener("click", this.analizar.bind(this));
    }

    analizar(event) {
        event.preventDefault();
        this.puntuacion = 0;

        const form = event.target.closest("form");

        const numero = form.querySelector("input[name=\"numeroEtapa\"]").value;
        if (Number(numero) === this.correctas.numeroEtapa) {
            this.puntuacion++;
        }

        const fecha = form.querySelector("input[name=\"fechaEtapa\"]").value;
        if (fecha === this.correctas.fechaEtapa) {
            this.puntuacion++;
        }

        const salida = form.querySelector("select[name=\"salidaEtapa\"]").value;
        if (salida === this.correctas.salidaEtapa) {
            this.puntuacion++;
        }

        const llegada = form.querySelector("select[name=\"llegadaEtapa\"]").value;
        if (llegada === this.correctas.llegadaEtapa) {
            this.puntuacion++;
        }

        const tipo = form.querySelector("input[name=\"tipoEtapa\"]:checked");
        if (tipo !== null && tipo.value === this.correctas.tipoEtapa) {
            this.puntuacion++;
        }

        const hitos = [...form.querySelectorAll("input[name=\"hitos\"]:checked")]
            .map(h => h.value)
            .sort();
        if (hitos.join() === this.correctas.hitos.join()) {
            this.puntuacion++;
        }

        const longitud = form.querySelector("input[name=\"longitudEtapa\"]").value;
        if (longitud !== "" && Number(longitud) === this.correctas.longitudEtapa) {
            this.puntuacion++;
        }

        const desnivel = form.querySelector("input[name=\"desnivelEtapa\"]").value;
        if (desnivel !== "" && Number(desnivel) === this.correctas.desnivelEtapa) {
            this.puntuacion++;
        }

        this.dureza = form.querySelector("input[name=\"durezaEtapa\"]").value;
        this.descripcion = form.querySelector("textarea[name=\"descripcionEtapa\"]").value;
        this.usuario = form.querySelector("input[name=\"nombreParticipante\"]").value;

        this.calificar();
    }

    calificar() {
        const form = document.querySelector("main form");

        const anterior = form.nextElementSibling;
        if (anterior !== null && anterior.tagName === "P") {
            anterior.remove();
        }

        const parrafo = document.createElement("p");
        parrafo.textContent = this.usuario + " has obtenido " + this.puntuacion +
            " puntos, la dureza que has asignado a la etapa es " + this.dureza +
            " y tu descripción " + this.descripcion;

        form.insertAdjacentElement("afterend", parrafo);
    }
}

const formulario = new Formulario();
