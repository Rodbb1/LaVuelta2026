class Carrusel {
    constructor(busqueda) {
        this.busqueda = busqueda;
        this.actual = 0;
        this.maximo = 4;
        this.fotografias = [];
    }

    getFotografias() {
        const flickrAPI = "https://api.flickr.com/services/feeds/photos_public.gne?jsoncallback=?";
        $.getJSON(flickrAPI, {
            tags: this.busqueda,
            tagmode: "any",
            format: "json"
        })
            .done(this.procesarJSONFotografias.bind(this))
            .fail(function () {
                $("main").append($("<p>").text("No se han podido cargar las fotografías de Flickr."));
            });
    }

    procesarJSONFotografias(datos) {
        this.fotografias = [];
        $.each(datos.items, function (i, item) {
            if (i >= 5) {
                return false;
            }
            this.fotografias.push({
                titulo: item.title,
                url: item.media.m.replace("_m.", "_z.")
            });
        }.bind(this));

        this.maximo = this.fotografias.length - 1;
        if (this.fotografias.length > 0) {
            this.mostrarFotografias();
        }
    }

    mostrarFotografias() {
        const foto = this.fotografias[this.actual];
        const articulo = $("<article>");
        articulo.append($("<h2>").text("Instantáneas de LaVuelta"));
        articulo.append($("<img>").attr({
            src: foto.url,
            alt: foto.titulo !== "" ? foto.titulo : "Fotografía de La Vuelta 2026"
        }));
        $("main > h2").after(articulo);

        setInterval(this.cambiarFotografia.bind(this), 3000);
    }

    cambiarFotografia() {
        this.actual = this.actual < this.maximo ? this.actual + 1 : 0;
        const foto = this.fotografias[this.actual];
        $("article h2 + img").attr({
            src: foto.url,
            alt: foto.titulo !== "" ? foto.titulo : "Fotografía de La Vuelta 2026"
        });
    }
}

const carrusel = new Carrusel("lavuelta2026,vuelta2026,lavuelta");
carrusel.getFotografias();
