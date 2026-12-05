/* ============================================================================
   MINEGUARD · Módulo de envío LoRa SX1278 (433 MHz) para ESP32 #1 (Nodo Mina)
   ----------------------------------------------------------------------------
   Uso para el equipo de sensores:
     1) Instala la librería "LoRa" de Sandeep Mistry en Arduino IDE.
     2) Copia este archivo en la misma carpeta de tu .ino.
     3) Incluye:   #include "lora_tx_mineguard.h"
     4) En setup(): iniciarLoRaMina();
     5) En loop():  enviarDatosLoRa(ch4_ppm, co_ppm, temp_c, hum_pct, vib, alerta);
   ============================================================================ */

#ifndef LORA_TX_MINEGUARD_H
#define LORA_TX_MINEGUARD_H

#include <Arduino.h>
#include <SPI.h>
#include <LoRa.h>
#include <math.h>

// Pines SPI del ESP32 (30 pines) hacia el módulo LoRa SX1278 433 MHz
// (Deja libres I2C GPIO21/22 para OLED y ADC1 GPIO34/35 para MQ-4 y MQ-7)
#define LORA_SCK_PIN   18
#define LORA_MISO_PIN  19
#define LORA_MOSI_PIN  23
#define LORA_SS_PIN    5
#define LORA_RST_PIN   14
#define LORA_DIO0_PIN  26

// Parámetros de radio (DEBEN coincidir con el ESP32 #2 Receptor)
#define LORA_FREQ_HZ   433E6   // 433 MHz (SX1278)
#define LORA_SYNC_WORD 0xA5    // Identificador privado MINEGUARD
#define LORA_SF        9       // Spreading Factor (buen alcance y penetración)
#define LORA_BW_HZ     125E3   // Ancho de banda 125 kHz
#define LORA_TX_POWER  17      // Potencia TX en dBm (2 a 20)

inline bool iniciarLoRaMina() {
  SPI.begin(LORA_SCK_PIN, LORA_MISO_PIN, LORA_MOSI_PIN, LORA_SS_PIN);
  LoRa.setPins(LORA_SS_PIN, LORA_RST_PIN, LORA_DIO0_PIN);

  if (!LoRa.begin(LORA_FREQ_HZ)) {
    Serial.println("[MINEGUARD][ERROR] No se detecto el modulo LoRa SX1278 (433 MHz).");
    return false;
  }

  LoRa.setSyncWord(LORA_SYNC_WORD);
  LoRa.setSpreadingFactor(LORA_SF);
  LoRa.setSignalBandwidth(LORA_BW_HZ);
  LoRa.setCodingRate4(5);
  LoRa.enableCrc();
  LoRa.setTxPower(LORA_TX_POWER);

  Serial.println("[MINEGUARD] LoRa SX1278 (433 MHz) iniciado correctamente.");
  return true;
}

/**
 * Envía una lectura por LoRa en el formato JSON exacto que espera
 * el receptor ESP32 #2 y el panel web MINEGUARD.
 *
 * @param ch4_ppm   Metano en ppm (MQ-4)
 * @param co_ppm    Monóxido de carbono en ppm (MQ-7)
 * @param temp_c    Temperatura en °C (DHT11)
 * @param hum_pct   Humedad relativa en % HR (DHT11)
 * @param vibracion true si el SW-420 detectó vibración, false si no
 * @param alerta    true si el nodo disparó alarma local (opcional)
 */
inline void enviarDatosLoRa(
  float ch4_ppm,
  float co_ppm,
  float temp_c,
  float hum_pct,
  bool vibracion,
  bool alerta = false
) {
  // Evitar NaN / Inf que romperían el JSON en la página web
  if (isnan(ch4_ppm) || isinf(ch4_ppm)) ch4_ppm = 0.0f;
  if (isnan(co_ppm)  || isinf(co_ppm))  co_ppm  = 0.0f;
  if (isnan(temp_c)  || isinf(temp_c))  temp_c  = 0.0f;
  if (isnan(hum_pct) || isinf(hum_pct)) hum_pct = 0.0f;

  char payload[128];
  snprintf(
    payload,
    sizeof(payload),
    "{\"ch4\":%.0f,\"co\":%.0f,\"temp\":%.1f,\"hum\":%.0f,\"vib\":%d,\"alerta\":%d}",
    ch4_ppm,
    co_ppm,
    temp_c,
    hum_pct,
    vibracion ? 1 : 0,
    alerta ? 1 : 0
  );

  LoRa.beginPacket();
  LoRa.print(payload);
  LoRa.endPacket();

  Serial.print("[LoRa TX] ");
  Serial.println(payload);
}

#endif // LORA_TX_MINEGUARD_H
