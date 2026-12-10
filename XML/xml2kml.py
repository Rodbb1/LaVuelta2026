import xml.etree.ElementTree as ET


class Kml:
    def __init__(self):
        self.raiz = ET.Element("kml", xmlns="http://www.opengis.net/kml/2.2")
        self.doc = ET.SubElement(self.raiz, "Document")
        self.addEstilo("salidaMeta", "ff0000ff")
        self.addEstilo("anonimo", "ff00ffff")
        self.addEstilo("sprint", "ffff0000")
        self.addEstilo("puerto", "ff00ff00")

    def addEstilo(self, nombre, color):
        estilo = ET.SubElement(self.doc, "Style", id=nombre)
        icono = ET.SubElement(estilo, "IconStyle")
        ET.SubElement(icono, "color").text = color

    def addPunto(self, nombre, lon, lat, alt, estilo):
        pm = ET.SubElement(self.doc, "Placemark")
        ET.SubElement(pm, "name").text = nombre
        ET.SubElement(pm, "styleUrl").text = "#" + estilo
        punto = ET.SubElement(pm, "Point")
        ET.SubElement(punto, "coordinates").text = lon + "," + lat + "," + alt

    def addLinea(self, nombre, coordenadas):
        pm = ET.SubElement(self.doc, "Placemark")
        ET.SubElement(pm, "name").text = nombre
        estilo = ET.SubElement(pm, "Style")
        linea = ET.SubElement(estilo, "LineStyle")
        ET.SubElement(linea, "color").text = "ff0000ff"
        ET.SubElement(linea, "width").text = "4"
        ls = ET.SubElement(pm, "LineString")
        ET.SubElement(ls, "tessellate").text = "1"
        ET.SubElement(ls, "coordinates").text = "\n" + "\n".join(coordenadas) + "\n"

    def escribir(self, archivo):
        arbol = ET.ElementTree(self.raiz)
        ET.indent(arbol)
        arbol.write(archivo, encoding="UTF-8", xml_declaration=True)


class Xml2Kml:
    NS = {"u": "http://www.uniovi.es"}

    def __init__(self, entrada, salida):
        self.entrada = entrada
        self.salida = salida
        self.arbol = ET.parse(entrada)
        self.raiz = self.arbol.getroot()

    def coordenadas(self, nodo):
        lon = nodo.find("./u:coordenadas/u:coordLongitud", self.NS).text
        lat = nodo.find("./u:coordenadas/u:latitud", self.NS).text
        alt = nodo.find("./u:coordenadas/u:altitud", self.NS).text
        return lon, lat, alt

    def convertir(self):
        kml = Kml()
        recorrido = []

        salida = self.raiz.find("./u:salida", self.NS)
        lon, lat, alt = self.coordenadas(salida)
        kml.addPunto("Salida: " + salida.find("./u:lugar", self.NS).text, lon, lat, alt, "salidaMeta")
        recorrido.append(lon + "," + lat + "," + alt)

        for hito in self.raiz.findall("./u:hitos/u:hito", self.NS):
            lon, lat, alt = self.coordenadas(hito)
            tipo = hito.get("tipo")
            nombre = hito.find("./u:nombre", self.NS)
            estilo = "sprint" if tipo.startswith("sprint") else "puerto"
            kml.addPunto(tipo + (": " + nombre.text if nombre is not None else ""), lon, lat, alt, estilo)
            
        for punto in self.raiz.findall("./u:puntosAnonimos/u:punto", self.NS):
            lon, lat, alt = self.coordenadas(punto)
            nombre = punto.find("./u:nombre", self.NS)
            kml.addPunto(nombre.text if nombre is not None else "", lon, lat, alt, "anonimo")
            recorrido.append(lon + "," + lat + "," + alt)

        llegada = self.raiz.find("./u:llegada", self.NS)
        lon, lat, alt = self.coordenadas(llegada)
        kml.addPunto("Meta: " + llegada.find("./u:lugar", self.NS).text, lon, lat, alt, "salidaMeta")
        recorrido.append(lon + "," + lat + "," + alt)

        kml.addLinea(self.raiz.find("./u:nombre", self.NS).text, recorrido)
        kml.escribir(self.salida)


if __name__ == "__main__":
    Xml2Kml("etapaEsquema.xml", "etapa.kml").convertir()
