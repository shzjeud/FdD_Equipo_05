# Entrega del modulo de software

## Descripcion

El modulo de software comprende un panel web de monitoreo ambiental vinculado al prototipo MINEGUARD. La interfaz permite visualizar las lecturas de los sensores, identificar estados de alerta, consultar el historial y observar los datos recibidos desde el nodo mina.

## Vistas del entorno de usuario

La vista principal presenta tarjetas de lectura para metano, monoxido de carbono, temperatura, humedad y vibracion. Tambien incluye el estado de conexion, el modo de demostracion o modo en vivo y los controles para iniciar una simulacion, conectar el receptor USB y consultar el historial.

La vista de historial permite revisar eventos, probar alertas, modificar temporalmente los umbrales de demostracion y exportar los registros en formato CSV.

## Flujo de funcionamiento

1. Los sensores del nodo mina generan las lecturas ambientales.
2. El ESP32 del nodo procesa los datos.
3. El modulo LoRa transmite la informacion a la estacion receptora.
4. El segundo ESP32 recibe los datos y los envia por USB a la computadora.
5. El panel web muestra las lecturas, estados y alertas al usuario.

## Archivos principales

- `web/index.html`: estructura de las vistas.
- `web/styles.css`: estilos y diseño visual.
- `web/app.js`: logica de simulacion, conexion USB, lectura de datos, alertas e historial.
- `firmware/esp32_nodo_mina_lora/`: firmware del nodo transmisor.
- `firmware/esp32_receptor_usb/`: firmware de la estacion receptora.

