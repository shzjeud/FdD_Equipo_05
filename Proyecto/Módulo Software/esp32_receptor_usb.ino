/* ============================================================================
   MINEGUARD · ESP32 #2 Receptor LoRa 433 MHz -> USB Serial para Panel Web
   ----------------------------------------------------------------------------
   Placa:    ESP32 DevKit V1 (30 pines)
   Módulo:   LoRa SX1278 433 MHz (SPI, 3.3 V)
   Librería: "LoRa" by Sandeep Mistry (Arduino Library Manager)
   Uso:      Conectar este ESP32 por cable USB de datos a la laptop y pulsar
             "Conectar USB" en web/index.html (Chrome o Edge).
   IMPORTANTE: Conectar siempre la antena 433 MHz al SX1278 antes de encender.
   ============================================================================ */

#include <SPI.h>
#include <LoRa.h>

// Pines SPI del ESP32 (30 pines) hacia el módulo LoRa SX1278 433 MHz
#define LORA_SCK_PIN   18
#define LORA_MISO_PIN  19
#define LORA_MOSI_PIN  23
#define LORA_SS_PIN    5
#define LORA_RST_PIN   14
#define LORA_DIO0_PIN  26

// Parámetros de radio (DEBEN ser iguales a los de lora_tx_mineguard.h)
#define LORA_FREQ_HZ   433E6
#define LORA_SYNC_WORD 0xA5
#define LORA_SF        9
#define LORA_BW_HZ     125E3

void setup() {
  Serial.begin(115200);
  delay(300);

  SPI.begin(LORA_SCK_PIN, LORA_MISO_PIN, LORA_MOSI_PIN, LORA_SS_PIN);
  LoRa.setPins(LORA_SS_PIN, LORA_RST_PIN, LORA_DIO0_PIN);

  while (!LoRa.begin(LORA_FREQ_HZ)) {
    Serial.println("[RECEPTOR][ERROR] No se detecta SX1278. Revisa cableado SPI/3.3V.");
    delay(2000);
  }

  LoRa.setSyncWord(LORA_SYNC_WORD);
  LoRa.setSpreadingFactor(LORA_SF);
  LoRa.setSignalBandwidth(LORA_BW_HZ);
  LoRa.setCodingRate4(5);
  LoRa.enableCrc();

  Serial.println("[RECEPTOR] MINEGUARD LoRa 433 MHz listo. Esperando paquetes...");
}

void loop() {
  int packetSize = LoRa.parsePacket();
  if (packetSize <= 0) {
    return;
  }

  String incoming = "";
  while (LoRa.available()) {
    incoming += (char)LoRa.read();
  }
  incoming.trim();

  // Validar que el paquete recibido sea un objeto JSON del nodo MINEGUARD
  if (incoming.startsWith("{") && incoming.endsWith("}")) {
    int rssi = LoRa.packetRssi();
    float snr = LoRa.packetSnr();

    // Inyectar RSSI y SNR al JSON y reenviar una sola línea por USB a la web
    String outJson = incoming.substring(0, incoming.length() - 1);
    outJson += ",\"rssi\":";
    outJson += String(rssi);
    outJson += ",\"snr\":";
    outJson += String(snr, 1);
    outJson += "}";

    Serial.println(outJson);
  }
}
