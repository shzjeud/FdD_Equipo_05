# MINEGUARD - Modulo de software

Este paquete contiene las vistas del entorno de usuario vinculadas al prototipo MINEGUARD y el software necesario para demostrar la comunicación entre el nodo de monitoreo y la estación receptora.

## Contenido

- `web/`: panel web local de monitoreo ambiental.
- `firmware/`: programas para el ESP32 del nodo mina y el ESP32 receptor USB.
- `documentacion/`: guía de uso, mapa de pines y guía de integración.
- `scripts/`: archivos para iniciar el panel en Windows y Linux/macOS.

## Vista del entorno de usuario

El panel web muestra:

- Lecturas de metano, monóxido de carbono, temperatura, humedad y vibración.
- Estado general del dispositivo y nivel de alerta.
- Gráficas de las variables ambientales.
- Historial de mediciones y eventos.
- Simulación para demostración sin hardware.
- Conexión USB con la estación receptora ESP32.
- Recepción de datos transmitidos mediante LoRa.
- Exportación del historial en formato CSV.

## Inicio rápido

1. Abrir `scripts/abrir_mineguard.bat` en Windows o ejecutar `scripts/abrir_mineguard.sh` en Linux/macOS.
2. Ingresar a `http://localhost:8000` usando Chrome o Edge.
3. Para una demostración sin hardware, seleccionar `Iniciar simulación`.
4. Para usar el prototipo, cargar primero los firmware de `firmware/` y conectar por USB el ESP32 receptor.

## Nota técnica

El sistema está organizado para trabajar con un ESP32 transmisor conectado a los sensores y un ESP32 receptor conectado a la computadora. La comunicación entre ambos se realiza mediante módulos LoRa de 433 MHz.

## Requisitos

- Google Chrome o Microsoft Edge.
- Arduino IDE para cargar los firmware.
- Placa ESP32 Dev Module.
- Librería LoRa de Sandeep Mistry.
- Cable USB de datos para el ESP32 receptor.

