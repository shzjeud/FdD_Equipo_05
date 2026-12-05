/* ============================================================================
   MINEGUARD · Ejemplo mínimo de integración para ESP32 #1 (Nodo Mina)
   ----------------------------------------------------------------------------
   Este archivo solo muestra cómo llamar a lora_tx_mineguard.h desde el código
   de medición de sensores de tus compañeros.
   IMPORTANTE: Nunca energices/transmitas el SX1278 sin su antena soldada.
   ============================================================================ */

#include "lora_tx_mineguard.h"

const unsigned long INTERVALO_ENVIO_MS = 2000; // Enviar cada 2 segundos
unsigned long ultimoEnvio = 0;

void setup() {
  Serial.begin(115200);
  delay(300);

  // Aquí tus compañeros inicializan MQ-4, MQ-7, DHT11, SW-420, OLED, Buzzer...

  // Inicializar transmisión LoRa 433 MHz
  while (!iniciarLoRaMina()) {
    delay(2000);
  }
}

void loop() {
  // 1) Aquí tus compañeros leen sus sensores reales y actualizan OLED / Buzzer
  float ch4_ppm   = 120.0f;  // <-- Reemplazar con lectura real MQ-4 (ppm)
  float co_ppm    = 8.0f;    // <-- Reemplazar con lectura real MQ-7 (ppm)
  float temp_c    = 26.4f;   // <-- Reemplazar con lectura real DHT11 (°C)
  float hum_pct   = 64.0f;   // <-- Reemplazar con lectura real DHT11 (% HR)
  bool  vibracion = false;   // <-- Reemplazar con lectura real SW-420
  bool  alerta    = false;   // <-- true si se activó la alarma local

  // 2) Enviar por LoRa cada 2 segundos (o de inmediato si hay alerta/vibración)
  unsigned long ahora = millis();
  if (alerta || vibracion || (ahora - ultimoEnvio >= INTERVALO_ENVIO_MS)) {
    ultimoEnvio = ahora;
    enviarDatosLoRa(ch4_ppm, co_ppm, temp_c, hum_pct, vibracion, alerta);
  }
}
