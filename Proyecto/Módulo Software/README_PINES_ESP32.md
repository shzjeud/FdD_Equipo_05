# MINEGUARD · Mapa de Pines del ESP32 (DevKit V1 · 30 pines)

Guía exacta de conexiones para **ambos ESP32 (30 pines)** usando módulos **LoRa SX1278 (433 MHz)** sin conflictos de pines, sin errores de arranque y protegiendo las entradas de `3.3 V` del ESP32.

---

## 1. Pines del `ESP32 #1` (Nodo Mina — Sensores + Alarma + OLED + LoRa)

### A) Módulo LoRa `SX1278` (433 MHz · SPI) — *Coincide con `lora_tx_mineguard.h`*

| Pin en `SX1278` | Pin en `ESP32 #1` | Nota importante |
| :--- | :--- | :--- |
| `3.3V` / `VCC` | `3V3` | **NUNCA conectar a 5 V** (quema el LoRa) |
| `GND` | `GND` | Tierra común |
| `SCK` | `GPIO18` | Reloj SPI (VSPI) |
| `MISO` | `GPIO19` | Entrada SPI |
| `MOSI` | `GPIO23` | Salida SPI |
| `NSS` / `CS` | `GPIO5` | Chip Select |
| `RST` / `RESET` | `GPIO14` | Reset del radio |
| `DIO0` | `GPIO26` | Señal de paquete listo |
| `ANT` | Antena resorte 433 MHz | **Soldar siempre antes de encender** |

---

### B) Pantalla, Sensores y Alarma local en `ESP32 #1`

| Componente | Pin del módulo | Pin en `ESP32 #1` / Fuente | Voltaje / Protección |
| :--- | :--- | :--- | :--- |
| **OLED 1.3" I2C** | `VCC` / `GND` | `3V3` / `GND` del ESP32 | Alimentar a `3.3 V` |
| **OLED 1.3" I2C** | `SDA` / `SCL` | `GPIO21` (SDA) / `GPIO22` (SCL) | Bus I2C estándar del ESP32 |
| **MQ-4 (Metano)** | `VCC` / `GND` | `5 V` (`MP1584`) / `GND` común | Calefactor requiere `5 V` |
| **MQ-4 (Metano)** | `AO` (analógico) | **`GPIO34`** *(ADC1)* | **¡OBLIGATORIO divisor de voltaje!** `10 kΩ` serie + `10 kΩ` a `GND` *(baja 5 V a 2.5 V máx.)* |
| **MQ-7 (Monóxido)** | `VCC` / `GND` | `5 V` (`MP1584`) / `GND` común | Calefactor requiere `5 V` |
| **MQ-7 (Monóxido)** | `AO` (analógico) | **`GPIO35`** *(ADC1)* | **¡OBLIGATORIO divisor de voltaje!** `10 kΩ` serie + `10 kΩ` a `GND` *(baja 5 V a 2.5 V máx.)* |
| **DHT11** | `VCC` / `GND` / `DATA` | `3V3` / `GND` / **`GPIO27`** | A `3.3 V` directo (si no trae pull-up interna, poner `10 kΩ` entre `DATA` y `3V3`) |
| **SW-420 (Vibración)** | `VCC` / `GND` / `DO` | `3V3` / `GND` / **`GPIO32`** | A `3.3 V` directo (ajustar sensibilidad con el potenciómetro azul) |
| **Buzzer activo 5 V** | `+` / `-` | `+` a `5 V` (`MP1584`), `-` vía **`BC547`** controlado por **`GPIO25`** | `GPIO25` → `1 kΩ` → Base `BC547`; Emisor a `GND`; Colector al `-` del buzzer *(+ diodo `1N4148` en antiparalelo al buzzer)* |
| **LED rojo 3 mm** | Ánodo (+) / Cátodo (-) | **`GPIO13`** → `330 Ω` → Ánodo / Cátodo a `GND` | Resistencia limitadora obligatoria |

---

### C) Alimentación del `ESP32 #1` (desde baterías 2S 18650 + BMS + MP1584)

| Origen | Destino | Regla crítica |
| :--- | :--- | :--- |
| Salida `MP1584` calibrada a **`5.00 V`** | Pin **`VIN` / `5V`** del ESP32 #1 + `VCC` de `MQ-4`, `MQ-7` y `Buzzer` | Calibrar con multímetro a `5.00 V` antes de conectar |
| `GND` de `MP1584` | `GND` del ESP32 #1 y de **todos** los sensores y el LoRa | Todas las tierras deben ir unidas |
| Pin `3V3` del ESP32 #1 | `VCC` de `LoRa SX1278`, `OLED 1.3"`, `DHT11` y `SW-420` | Todos trabajan a `3.3 V` nativo |

---

## 2. Pines del `ESP32 #2` (Receptor USB para la laptop)

El `ESP32 #2` **solo lleva el módulo LoRa `SX1278` (433 MHz)** y se alimenta directo por el cable USB de datos conectado a la laptop:

| Pin en `SX1278` | Pin en `ESP32 #2` |
| :--- | :--- |
| `3.3V` / `VCC` | `3V3` *(¡nunca 5 V!)* |
| `GND` | `GND` |
| `SCK` | `GPIO18` |
| `MISO` | `GPIO19` |
| `MOSI` | `GPIO23` |
| `NSS` / `CS` | `GPIO5` |
| `RST` / `RESET` | `GPIO14` |
| `DIO0` | `GPIO26` |
| `ANT` | Antena resorte 433 MHz soldada |

---

## 3. Reglas rápidas de pines del ESP32 (qué evitar)

1. **Entradas analógicas (`MQ-4` y `MQ-7`):** usar siempre pines de **ADC1** (`GPIO32`, `GPIO33`, `GPIO34`, `GPIO35`, `GPIO36`, `GPIO39`). **No usar ADC2** (`GPIO0, 2, 4, 12, 13, 14, 15, 25, 26, 27`) para lecturas analógicas si algún día activan WiFi, porque fallan al coexistir con WiFi.
2. **Solo entrada (sin salida):** `GPIO34`, `GPIO35`, `GPIO36` y `GPIO39` solo leen señales (perfectos para `MQ-4` y `MQ-7`, nunca para controlar LED/buzzer).
3. **Pines de arranque (*strapping pins*) a evitar:** no conectar sensores que cambien de estado en **`GPIO0`**, **`GPIO2`**, **`GPIO12`** ni **`GPIO15`**, o el ESP32 podría no encender ni dejar subir código por Arduino IDE.
4. **Nivel lógico máximo `3.3 V`:** ningún pin `GPIO` del ESP32 soporta `5 V` directo. Por eso `MQ-4` y `MQ-7` (alimentados a `5 V`) llevan divisor resistivo `10 kΩ + 10 kΩ` en su salida `AO` (y en el código multiplican el voltaje medido × 2).
5. **Si tus compañeros ya usaron alguno de los pines del LoRa:** solo cambien el número en las líneas `#define LORA_...` al inicio de `firmware/esp32_nodo_mina_lora/lora_tx_mineguard.h`.
