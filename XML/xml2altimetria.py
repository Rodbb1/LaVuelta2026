import xml.etree.ElementTree as ET


class Svg:
    def __init__(self, ancho, alto):
        self.ancho = ancho
        self.alto = alto
        escala = ancho / 640
        self.raiz = ET.Element("svg", xmlns="http://www.w3.org/2000/svg", version="1.1",
                               viewBox="0 0 " + str(ancho) + " " + str(alto),
                               width="640", height=str(round(alto / escala)))
        ET.SubElement(self.raiz, "rect", x="0", y="0", width=str(ancho), height=str(alto),
                      style="fill:white;stroke:black;stroke-width:1")

    def addPolilinea(self, puntos):
        ET.SubElement(self.raiz, "polyline", points=" ".join(puntos),
                      style="fill:#A50000;stroke:black;stroke-width:2")

    def addLinea(self, x1, y1, x2, y2):
        ET.SubElement(self.raiz, "line", x1=str(x1), y1=str(y1), x2=str(x2), y2=str(y2),
                      style="stroke:black;stroke-width:1;stroke-dasharray:4")

    def addTexto(self, texto, x, y, vertical=False, tam=14):
        atributos = {"x": str(x), "y": str(y), "font-size": str(tam),
                     "font-family": "Verdana, sans-serif", "fill": "black"}
        if vertical:
            atributos["transform"] = "rotate(-90 " + str(x) + " " + str(y) + ")"
        ET.SubElement(self.raiz, "text", atributos).text = texto

    def escribir(self, archivo):
        arbol = ET.ElementTree(self.raiz)
        ET.indent(arbol)
        arbol.write(archivo, encoding="UTF-8", xml_declaration=True)


class Xml2Altimetria:
    NS = {"u": "http://www.uniovi.es"}
    ANCHO = 1000
    ALTO = 580
    MARGEN_X = 70
    BASE = 500
    ALTURA_GRAFICO = 170

    def __init__(self, entrada, salida):
        self.salida = salida
        self.raiz = ET.parse(entrada).getroot()

    def leerPuntos(self):
        puntos = []
        salida = self.raiz.find("./u:salida", self.NS)
        puntos.append((salida.find("./u:lugar", self.NS).text, 0.0,
                       float(salida.find("./u:coordenadas/u:altitud", self.NS).text)))

        for punto in self.raiz.findall("./u:puntosAnonimos/u:punto", self.NS):
            nombre = punto.find("./u:nombre", self.NS)
            puntos.append((nombre.text if nombre is not None else "",
                           float(punto.find("./u:distanciaSalida", self.NS).text),
                           float(punto.find("./u:coordenadas/u:altitud", self.NS).text)))

        llegada = self.raiz.find("./u:llegada", self.NS)
        puntos.append((llegada.find("./u:lugar", self.NS).text,
                       float(self.raiz.find("./u:longitud", self.NS).text),
                       float(llegada.find("./u:coordenadas/u:altitud", self.NS).text)))
        return puntos

    def convertir(self):
        puntos = self.leerPuntos()
        distancia = puntos[-1][1]
        altitudMax = max(p[2] for p in puntos)
        anchoUtil = self.ANCHO - 2 * self.MARGEN_X

        svg = Svg(self.ANCHO, self.ALTO)
        vertices = [str(self.MARGEN_X) + "," + str(self.BASE)]
        xAnterior = None
        desplazado = False
        for nombre, km, alt in puntos:
            x = round(self.MARGEN_X + km / distancia * anchoUtil, 1)
            y = round(self.BASE - alt / altitudMax * self.ALTURA_GRAFICO, 1)
            vertices.append(str(x) + "," + str(y))
            svg.addLinea(x, y, x, 300)
            svg.addTexto(nombre + " / " + str(int(alt)) + " m", x + 5, 295, vertical=True, tam=13)
            desplazado = xAnterior is not None and x - xAnterior < 40 and not desplazado
            svg.addTexto(str(km), x - 12, self.BASE + (40 if desplazado else 22), tam=12)
            xAnterior = x
        vertices.append(str(self.MARGEN_X + anchoUtil) + "," + str(self.BASE))
        vertices.append(str(self.MARGEN_X) + "," + str(self.BASE))

        svg.addPolilinea(vertices)
        svg.addTexto("km", self.ANCHO - 40, self.BASE + 22, tam=12)
        svg.addTexto("Desnivel positivo: " + self.raiz.find("./u:desnivel", self.NS).text + " m",
                     self.ANCHO / 2 - 110, self.ALTO - 10, tam=16)
        svg.escribir(self.salida)


if __name__ == "__main__":
    Xml2Altimetria("etapaEsquema.xml", "altimetria.svg").convertir()
