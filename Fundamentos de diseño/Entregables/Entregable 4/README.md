# Entregable 4 — MINEGUARD (Equipo 05)

Dispositivo portátil para el monitoreo y alerta de condiciones ambientales en entornos mineros.

| Carpeta / archivo | Contenido |
| :--- | :--- |
| `Bocetos/` | Bocetos de los conceptos de solución y representación del Concepto 1 con la configuración final. |
| `Diagrama_de_bloques/` | Arquitectura general, diagrama de bloques del hardware y diagrama de flujo del firmware (ESP32 + LoRa). |
| `Esquematico_EasyEDA/` | Esquemáticos de la Placa C (control) y la Placa P (potencia) y enlace al proyecto de EasyEDA Pro. |
| `Modelado_3D/` | Enlace al ensamblaje en Onshape (REV L). |
| `Modelos_STL_Piezas/` | Ubicación de los modelos STL de las piezas impresas en 3D. |
| `PLANOS DXF/` | Indicaciones para los planos en formato DXF. |
| `Planos acotados_MINEGUARD_Equipo05/` | Planos acotados en PDF de las 18 piezas de la versión final. |
| `Informe_Tecnico_Entregable_4_MINEGUARD.md` | Enlace al informe técnico del proyecto. |

## Configuración final del prototipo

- Dispositivo portátil: ESP32 DevKit V1, sensores MQ-4, MQ-7, DHT11 y SW-420, pantalla OLED de 1,3", buzzer activo, LED rojo, módulo LoRa SX1278 (433 MHz).
- Estación receptora externa: segundo ESP32 y segundo módulo LoRa SX1278, conectados por USB a una computadora con el panel web.
- Energía: 2 × INR18650-25R en 2S, BMS 2S, fusible T3,15 A, interruptor KCD1 y regulador MP1584 a 5,0 V.
- Mecánica: carcasa impresa en 3D (PLA) de 193 × 132 × 67 mm, cassette de lamas a 35°, soportes, separadores, placa clip posterior y clip de cinturón.

## Integrantes

Chavez Lozano, Jose Fernando · Chuyma Vargas, Willian · Jara Castañeda, Amador Antonio · Saldaña Rodriguez, Jose Gonzalo · Soriano Cordova, Richard Aaron
