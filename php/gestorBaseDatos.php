<?php
/*
 * Clase GestorBaseDatos - Capa de Modelo y Persistencia (LaVuelta2026)
 *
 * Gestiona la conexión con el servidor MySQL, la creación y mantenimiento de la
 * base de datos en Tercera Forma Normal (3FN), la importación de datos desde
 * ficheros heterogéneos (SQL, CSV, JSON y XML), la extracción web mediante scraping
 * y las consultas SQL necesarias para generar las clasificaciones oficiales de LaVuelta 2026.
 *
 * v1 - Jaime Solís Martínez
 * v2 - B. Cristina Pelayo García-Bustelo
 */

declare(strict_types=1);
require_once __DIR__ . '/scraper.php';

class GestorBaseDatos
{
    /* URL base que contiene las clasificaciones para usar en el scraper */
    private string $urlBaseEtapa = "https://www.lavuelta.es/es/clasificaciones/etapa-";

    /* Datos de conexión con el servidor MySQL de XAMPP */
    private string $server;
    private string $username;
    private string $password;
    private string $database;

    /* Rutas de los ficheros de datos */
    private string $archivoEtapas;
    private string $archivoEtapa21;
    private string $archivoEquipos;
    private string $archivoAbandonos;

    public function __construct()
    {
        $this->server = "localhost";
        $this->username = "DBUSERSEW";
        $this->password = "DBPSWDSEW";
        $this->database = "lavuelta2026";

        $this->archivoEtapas = __DIR__ . "/etapas.csv";
        $this->archivoEtapa21 = __DIR__ . "/etapa21.csv";
        $this->archivoEquipos = __DIR__ . "/../js/recursos/lavuelta.json";
        $this->archivoAbandonos = __DIR__ . "/abandonos.xml";
    }

    /* Establece una conexión con el servidor de bases de datos MySQL */
    private function conectarServidor(): mysqli
    {
        try {
            return new mysqli($this->server, $this->username, $this->password);
        } catch (mysqli_sql_exception $e) {
            throw new Exception("No se pudo conectar con el servidor de base de datos: " . $e->getMessage());
        }
    }

    /* Establece una conexión con la base de datos */
    private function conectarBaseDatos(): mysqli
    {
        try {
            $conexion = new mysqli($this->server, $this->username, $this->password, $this->database);
            $conexion->set_charset("utf8mb4"); /* Codificación de caracteres para nombres con tildes */
            return $conexion;
        } catch (mysqli_sql_exception $e) {
            throw new Exception("No se pudo conectar con la base de datos '{$this->database}': " . $e->getMessage());
        }
    }

    /* Lee y valida el contenido de un archivo .sql ubicado en la carpeta scripts-SQL */
    private function leerScriptSQL(string $nombreScript): string
    {
        $ruta = __DIR__ . "/scripts-SQL/" . $nombreScript;

        if (!file_exists($ruta)) {
            throw new Exception("No se encuentra el archivo '$ruta'.");
        }

        $contenido = file_get_contents($ruta);
        if ($contenido === false) {
            throw new Exception("No se pudo leer el contenido de '$ruta'.");
        }

        return $contenido;
    }

    /* Devuelve la sentencia de un script .sql sin las líneas de comentario, lista para una sentencia preparada */
    private function leerSentenciaSQL(string $nombreScript): string
    {
        $lineas = explode("\n", $this->leerScriptSQL($nombreScript));
        $sentencia = [];
        foreach ($lineas as $linea) {
            if (!str_starts_with(trim($linea), "--")) {
                $sentencia[] = $linea;
            }
        }
        return rtrim(trim(implode("\n", $sentencia)), ";");
    }

    /* Ejecuta un script con varias sentencias SQL y consume todos sus resultados */
    private function ejecutarScript(mysqli $conexion, string $script): void
    {
        $conexion->multi_query($script);
        do {
            $resultado = $conexion->store_result();
            if ($resultado instanceof mysqli_result) {
                $resultado->free();
            }
        } while ($conexion->more_results() && $conexion->next_result());
    }

    /* Elimina el BOM UTF-8 que puede aparecer al principio de los ficheros CSV */
    private function quitarBOM(string $texto): string
    {
        return str_starts_with($texto, "\u{FEFF}") ? substr($texto, 3) : $texto;
    }

    /* Crea la base de datos y todas sus tablas ejecutando el script SQL inicial */
    public function crearBaseDatos(): string
    {
        $conexion = null;
        try {
            $conexion = $this->conectarServidor();
            $this->ejecutarScript($conexion, $this->leerScriptSQL("crearBD-Lavuelta2026.sql"));
            return "Base de datos '{$this->database}' creada correctamente.";
        } catch (Exception $e) {
            return "Error al crear la base de datos: " . $e->getMessage();
        } finally {
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Elimina por completo la base de datos (estructura y datos) ejecutando el script SQL de borrado */
    public function borrarBaseDatos(): string
    {
        $conexion = null;
        try {
            $conexion = $this->conectarServidor();
            $this->ejecutarScript($conexion, $this->leerScriptSQL("borrarBD-Lavuelta2026.sql"));
            return "Base de datos '{$this->database}' borrada correctamente.";
        } catch (Exception $e) {
            return "Error al borrar la base de datos: " . $e->getMessage();
        } finally {
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Vacía el contenido de todas las tablas ejecutando el script SQL de reinicialización */
    public function inicializarBaseDatos(): string
    {
        $conexion = null;
        try {
            $conexion = $this->conectarBaseDatos();
            $this->ejecutarScript($conexion, $this->leerScriptSQL("reinicializarBD-Lavuelta2026.sql"));
            return "Base de datos '{$this->database}' reinicializada: se han vaciado todas las tablas.";
        } catch (Exception $e) {
            return "Error al reinicializar la base de datos: " . $e->getMessage();
        } finally {
            if ($conexion !== null) {
                try {
                    $conexion->query("SET FOREIGN_KEY_CHECKS = 1");
                } catch (Exception $e) {
                }
                $conexion->close();
            }
        }
    }

    /* Carga la información de las 21 etapas de la carrera desde el archivo en formato CSV (etapas.csv) */
    public function cargarCSV(): string
    {
        $conexion = null;
        $fichero = null;
        try {
            $fichero = fopen($this->archivoEtapas, "r");
            if ($fichero === false) {
                throw new Exception("No se pudo abrir el archivo de etapas.");
            }

            $conexion = $this->conectarBaseDatos();
            $sentencia = $conexion->prepare($this->leerSentenciaSQL("insertarEtapa.sql"));

            fgetcsv($fichero, 0, ";", "\"", "\\");
            $conexion->begin_transaction();
            $cargadas = 0;
            while (($fila = fgetcsv($fichero, 0, ";", "\"", "\\")) !== false) {
                if (count($fila) < 5) {
                    continue;
                }
                $etapa = (int) $this->quitarBOM($fila[0]);
                $fecha = trim($fila[1]);
                $salida = trim($fila[2]);
                $llegada = trim($fila[3]);
                $kilometros = (float) str_replace(["km", ","], ["", "."], $fila[4]);

                $sentencia->bind_param("isssd", $etapa, $fecha, $salida, $llegada, $kilometros);
                $sentencia->execute();
                $cargadas++;
            }
            $conexion->commit();
            $sentencia->close();

            return "Se han cargado $cargadas etapas desde etapas.csv.";
        } catch (Exception $e) {
            if ($conexion !== null) {
                $conexion->rollback();
            }
            return "Error al cargar las etapas: " . $e->getMessage();
        } finally {
            if ($fichero !== null && $fichero !== false) {
                fclose($fichero);
            }
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Carga los equipos y sus corredores desde el archivo en formato JSON (lavuelta.json) */
    public function cargarJSON(): string
    {
        $conexion = null;
        try {
            $contenido = file_get_contents($this->archivoEquipos);
            if ($contenido === false) {
                throw new Exception("No se pudo leer el archivo lavuelta.json.");
            }
            $datos = json_decode($contenido, true, 512, JSON_THROW_ON_ERROR);

            $conexion = $this->conectarBaseDatos();
            $insertarEquipo = $conexion->prepare($this->leerSentenciaSQL("insertarEquipo.sql"));
            $insertarCorredor = $conexion->prepare($this->leerSentenciaSQL("insertarCorredor.sql"));

            $conexion->begin_transaction();
            $equipos = 0;
            $corredores = 0;
            foreach ($datos["equipos"] as $indice => $equipo) {
                $idEquipo = $indice + 1;
                $codigo = $equipo["codigo_uci"];
                $nombreEquipo = $equipo["nombre"];
                $insertarEquipo->bind_param("iss", $idEquipo, $codigo, $nombreEquipo);
                $insertarEquipo->execute();
                $equipos++;

                foreach ($equipo["corredores"] as $corredor) {
                    $dorsal = (int) $corredor["dorsal"];
                    $nombre = $corredor["nombre"] . " " . $corredor["apellidos"];
                    $nacionalidad = $corredor["nacionalidad_codigo"];
                    $insertarCorredor->bind_param("issi", $dorsal, $nombre, $nacionalidad, $idEquipo);
                    $insertarCorredor->execute();
                    $corredores++;
                }
            }
            $conexion->commit();
            $insertarEquipo->close();
            $insertarCorredor->close();

            return "Se han cargado $equipos equipos y $corredores corredores desde lavuelta.json.";
        } catch (Exception $e) {
            if ($conexion !== null) {
                $conexion->rollback();
            }
            return "Error al cargar los equipos y corredores: " . $e->getMessage();
        } finally {
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Carga los abandonos de la carrera desde el archivo en formato XML (abandonos.xml) */
    public function cargarXML(): string
    {
        $conexion = null;
        try {
            libxml_use_internal_errors(true);
            $xml = simplexml_load_file($this->archivoAbandonos);
            if ($xml === false) {
                throw new Exception("No se pudo leer el archivo abandonos.xml.");
            }

            $conexion = $this->conectarBaseDatos();
            $sentencia = $conexion->prepare($this->leerSentenciaSQL("insertarAbandono.sql"));

            $conexion->begin_transaction();
            $cargados = 0;
            foreach ($xml->etapa as $etapa) {
                $numEtapa = (int) $etapa["numero"];
                foreach ($etapa->abandono as $abandono) {
                    $dorsal = (int) $abandono["dorsal"];
                    $motivo = trim((string) $abandono);
                    $sentencia->bind_param("iis", $dorsal, $numEtapa, $motivo);
                    $sentencia->execute();
                    $cargados++;
                }
            }
            $conexion->commit();
            $sentencia->close();

            return "Se han cargado $cargados abandonos desde abandonos.xml.";
        } catch (Exception $e) {
            if ($conexion !== null) {
                $conexion->rollback();
            }
            return "Error al cargar los abandonos: " . $e->getMessage();
        } finally {
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Llama al scraper para obtener los corredores clasificados en una etapa concreta */
    /* Para la etapa 21 los datos se leen de etapa21.csv */
    private function descargarDatosEtapa(int $numEtapa): array
    {
        if ($numEtapa === 21) {
            /* Lee la información de la etapa 21 desde el fichero etapa21.csv y la devuelve */
            $fichero = null;
            try {
                $fichero = fopen($this->archivoEtapa21, "r");
                if ($fichero === false) {
                    throw new Exception("No se pudo abrir el archivo etapa21.csv.");
                }
                fgetcsv($fichero, 0, ";", "\"", "\\");
                $filas = [];
                while (($fila = fgetcsv($fichero, 0, ";", "\"", "\\")) !== false) {
                    if (count($fila) >= 8) {
                        $filas[] = $fila;
                    }
                }
                return $filas;
            } finally {
                if ($fichero !== null && $fichero !== false) {
                    fclose($fichero);
                }
            }
        }

        /* Procesa la información de la etapa desde ScraperVuelta y la devuelve */
        $scraper = new ScraperVuelta($this->urlBaseEtapa . $numEtapa);
        $filas = [];
        foreach ($scraper->procesar() as $corredor) {
            $filas[] = $corredor->toArray();
        }
        return $filas;
    }

    /* Vacía las clasificaciones previas y carga desde la etapa 1 hasta la etapa indicada utilizando el método descargarDatosEtapa */
    public function obtenerClasificacionEtapas(int $etapa): string
    {
        set_time_limit(600);

        $conexion = null;
        try {
            $conexion = $this->conectarBaseDatos();
            $this->ejecutarScript($conexion, $this->leerScriptSQL("vaciarClasificacionEtapa.sql"));

            $dorsales = [];
            $resultado = $conexion->query("SELECT dorsal FROM corredores");
            while ($fila = $resultado->fetch_assoc()) {
                $dorsales[(int) $fila["dorsal"]] = true;
            }
            $resultado->free();
            if (empty($dorsales)) {
                throw new Exception("Primero hay que cargar los equipos y corredores (JSON).");
            }

            $sentencia = $conexion->prepare($this->leerSentenciaSQL("insertarClasificacionEtapa.sql"));
            $total = 0;

            for ($numEtapa = 1; $numEtapa <= $etapa; $numEtapa++) {
                $filas = $this->descargarDatosEtapa($numEtapa);
                $tiempoGanador = 0;

                $conexion->begin_transaction();
                foreach ($filas as $fila) {
                    [$puesto, , $dorsalTexto, , $tiempo, $diferencia, $bonificacion, $penalizacion] = $fila;
                    $dorsal = (int) $dorsalTexto;
                    if (!ctype_digit(trim($puesto)) || !isset($dorsales[$dorsal])) {
                        continue;
                    }

                    $posicion = (int) $puesto;
                    $segundos = $this->tiempoEnSegundos($tiempo);
                    if ($segundos === 0 && $tiempoGanador > 0) {
                        $segundos = $tiempoGanador + $this->tiempoEnSegundos($diferencia);
                    }
                    if ($tiempoGanador === 0) {
                        $tiempoGanador = $segundos;
                    }
                    $bonus = $this->tiempoEnSegundos($bonificacion);
                    $penal = $this->tiempoEnSegundos($penalizacion);

                    $sentencia->bind_param("iiiiii", $numEtapa, $dorsal, $posicion, $segundos, $bonus, $penal);
                    $sentencia->execute();
                    $total++;
                }
                $conexion->commit();
            }
            $sentencia->close();

            return "Clasificaciones cargadas de la etapa 1 a la etapa $etapa ($total registros).";
        } catch (Exception $e) {
            if ($conexion !== null) {
                try {
                    $conexion->rollback();
                } catch (Exception $ignorada) {
                }
            }
            return "Error al obtener las clasificaciones: " . $e->getMessage();
        } finally {
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Método que abre una única conexión, detecta cual es la última etapa y devuelve todos los datos de las clasificaciones */
    public function obtenerDatosClasificaciones(): array
    {
        $datos = [
            'etapaActual' => 0,
            'infoEtapa'   => '',
            'etapa'       => [],
            'general'     => [],
            'equipos'     => []
        ];

        $conexion = $this->conectarBaseDatos();
        try {
            $resultado = $conexion->query($this->leerSentenciaSQL("consultarUltimaEtapa.sql"));
            $fila = $resultado->fetch_assoc();
            $resultado->free();

            $ultima = (int) ($fila["ultima"] ?? 0);
            if ($ultima === 0) {
                return $datos;
            }

            $datos['etapaActual'] = $ultima;
            $datos['infoEtapa'] = $this->obtenerInfoEtapa($conexion, $ultima);
            $datos['etapa'] = $this->obtenerClasificacionEtapaIndividual($conexion, $ultima);
            $datos['general'] = $this->obtenerClasificacionGeneral($conexion, $ultima);
            $datos['equipos'] = $this->obtenerClasificacionEquipos($conexion, $ultima);

            return $datos;
        } catch (mysqli_sql_exception $e) {
            throw new Exception("Error al consultar las clasificaciones: " . $e->getMessage());
        } finally {
            $conexion->close();
        }
    }

    /* Devuelve el texto ("Salida > Llegada - dd/mm/aaaa") de una etapa concreta */
    private function obtenerInfoEtapa(mysqli $conexion, int $etapa): string
    {
        $sentencia = $conexion->prepare($this->leerSentenciaSQL("consultarInfoEtapa.sql"));
        $sentencia->bind_param("i", $etapa);
        $sentencia->execute();
        $fila = $sentencia->get_result()->fetch_assoc();
        $sentencia->close();

        if ($fila === null) {
            return "";
        }

        $fecha = DateTime::createFromFormat("Y-m-d", $fila["fecha"]);
        return $fila["salida"] . " > " . $fila["llegada"] . " - " . $fecha->format("d/m/Y");
    }

    /* Clasificación individual de una etapa concreta */
    private function obtenerClasificacionEtapaIndividual(mysqli $conexion, int $etapa): array
    {
        $sentencia = $conexion->prepare($this->leerSentenciaSQL("consultarClasificacionEtapa.sql"));
        $sentencia->bind_param("i", $etapa);
        $sentencia->execute();
        $filas = $sentencia->get_result()->fetch_all(MYSQLI_ASSOC);
        $sentencia->close();

        return $filas;
    }

    /* Clasificación general individual acumulada hasta $hastaEtapa */
    private function obtenerClasificacionGeneral(mysqli $conexion, int $hastaEtapa): array
    {
        $sentencia = $conexion->prepare($this->leerSentenciaSQL("consultarClasificacionGeneral.sql"));
        $sentencia->bind_param("ii", $hastaEtapa, $hastaEtapa);
        $sentencia->execute();
        $filas = $sentencia->get_result()->fetch_all(MYSQLI_ASSOC);
        $sentencia->close();

        $clasificacion = [];
        foreach ($filas as $indice => $fila) {
            $clasificacion[] = [
                'posicion'     => $indice + 1,
                'dorsal'       => $fila['dorsal'],
                'ciclista'     => $fila['ciclista'],
                'nacionalidad' => $fila['nacionalidad'],
                'equipo'       => $fila['equipo'],
                'tiempo'       => $this->formatearTiempo((int) $fila['total_segundos'])
            ];
        }
        return $clasificacion;
    }

    /* Clasificación general por equipos hasta $hastaEtapa (suma de los 3 mejores tiempos por etapa) */
    private function obtenerClasificacionEquipos(mysqli $conexion, int $hastaEtapa): array
    {
        $sentencia = $conexion->prepare($this->leerSentenciaSQL("consultarClasificacionEquipos.sql"));
        $sentencia->bind_param("i", $hastaEtapa);
        $sentencia->execute();
        $filas = $sentencia->get_result()->fetch_all(MYSQLI_ASSOC);
        $sentencia->close();

        /* Los resultados llegan ordenados por etapa, equipo y tiempo: se suman los 3 primeros de cada grupo */
        $mejores = [];
        $equipos = [];
        foreach ($filas as $fila) {
            $etapa = (int) $fila['etapa'];
            $id = (int) $fila['id_equipo'];
            $equipos[$id] = ['codigo_uci' => $fila['codigo_uci'], 'equipo' => $fila['equipo']];
            $mejores[$etapa][$id][] = (int) $fila['tiempo_segundos'];
        }

        $totales = [];
        $etapasPuntuadas = [];
        foreach ($mejores as $etapa => $porEquipo) {
            foreach ($porEquipo as $id => $tiempos) {
                if (count($tiempos) < 3) {
                    continue;
                }
                $totales[$id] = ($totales[$id] ?? 0) + array_sum(array_slice($tiempos, 0, 3));
                $etapasPuntuadas[$id] = ($etapasPuntuadas[$id] ?? 0) + 1;
            }
        }

        /* Solo se clasifican los equipos que han tenido 3 corredores en meta en todas las etapas */
        $numEtapas = count($mejores);
        $totales = array_filter($totales, fn($id) => $etapasPuntuadas[$id] === $numEtapas, ARRAY_FILTER_USE_KEY);
        asort($totales);

        $clasificacion = [];
        $posicion = 1;
        foreach ($totales as $id => $segundos) {
            $clasificacion[] = [
                'posicion'   => $posicion++,
                'codigo_uci' => $equipos[$id]['codigo_uci'],
                'equipo'     => $equipos[$id]['equipo'],
                'tiempo'     => $this->formatearTiempo($segundos)
            ];
        }
        return $clasificacion;
    }

    /* Convierte segundos en texto con formato h:mm:ss (admite más de 24 horas) */
    private function formatearTiempo(int $segundos): string
    {
        return sprintf("%d:%02d:%02d", intdiv($segundos, 3600), intdiv($segundos % 3600, 60), $segundos % 60);
    }

    /* Convierte cadenas de tiempo ("04h 58' 01''", "B : 10''") a segundos enteros */
    private function tiempoEnSegundos(string $tiempo): int
    {
        $limpio = trim(str_replace(['B :', 'P :', '+', 'h', "''", "'"], ' ', $tiempo));

        if ($limpio === '' || $limpio === '-') {
            return 0;
        }

        $partes = array_map('intval', preg_split('/\s+/', $limpio));

        if (count($partes) === 3) {
            return ($partes[0] * 3600) + ($partes[1] * 60) + $partes[2];
        }
        if (count($partes) === 2) {
            return ($partes[0] * 60) + $partes[1];
        }

        return $partes[0] ?? 0;
    }

} // Fin de la clase GestorBaseDatos
