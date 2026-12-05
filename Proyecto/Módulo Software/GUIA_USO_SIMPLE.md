# MINEGUARD · Guía Simple de Uso

Cómo abrir y usar el panel web **MINEGUARD** en tu laptop (**100 % sin internet**).

---

## 1. Cómo abrir el panel web

1. Descomprime la carpeta `mineguard-web-lora` en tu laptop.
2. Inicia el panel local (necesario para que Chrome/Edge permita usar el puerto USB):
   - **Windows:** haz doble clic en `abrir_mineguard.bat` *(deja abierta la ventana negra)*.
   - **Linux / Mac:** abre terminal en la carpeta y ejecuta `./abrir_mineguard.sh`.
   - **Alternativa (VS Code):** clic derecho en `web/index.html` → **Open with Live Server**.
3. Abre **`http://localhost:8000`** en **Google Chrome** o **Microsoft Edge**.

---

## 2. Dos formas de usarlo

### A) Probar sin hardware (Simulación)
- Haz clic en **▶ Iniciar simulación** para ver lecturas en vivo (incluye ciclos normales, precaución **naranja** y peligro **rojo intenso**).
- Cambia la gráfica entre **`CH₄`**, **`CO`**, **`Temp.`** y **`HR`**.
- Haz clic en **Historial** para ver todos los registros, pulsar **Probar alerta** (1.er clic = **naranja**, 2.º clic = **rojo intenso**), ajustar umbrales o **Exportar CSV**.

### B) Usar con los 2 ESP32 + LoRa reales
1. Enciende el **ESP32 #1** (Nodo Mina con sensores y `lora_tx_mineguard.h` cargado).
2. Conecta el **ESP32 #2** (con `esp32_receptor_usb.ino` cargado) a tu laptop usando un **cable USB de datos**.
3. Asegúrate de tener **cerrado el Monitor Serie de Arduino IDE** (si queda abierto bloquea el puerto USB).
4. En el panel web, haz clic en **Conectar USB** y elige el puerto del ESP32 (`CP210x` o `CH340`).
5. El panel cambiará a **EN VIVO · LORA 433 MHZ** y mostrará los datos reales y la señal `dBm` al instante.

---

## 3. Qué significan los colores y umbrales (Norma Minera Perú `D.S. 024-2016-EM`)

| Variable | Normal (Blanco / Azul) | Naranja (Precaución) | Rojo intenso (Peligro crítico) |
| :--- | :---: | :---: | :---: |
| **Metano (`CH₄` · MQ-4)** | `< 5 000 ppm` | **≥ 5 000 ppm** *(10 % LEL · ventilar)* | **≥ 10 000 ppm** *(20 % LEL · riesgo explosivo / evacuar)* |
| **Monóxido (`CO` · MQ-7)** | `< 25 ppm` | **≥ 25 ppm** *(límite TWA 8 h · Anexo 15)* | **≥ 100 ppm** *(intoxicación aguda / evacuar)* |
| **Temperatura (`DHT11`)** | `< 32 °C` | **≥ 32 °C** *(estrés térmico)* | **≥ 38 °C** *(riesgo golpe de calor)* |
| **Humedad (`DHT11`)** | `< 85 % HR` | **≥ 85 % HR** *(condensación)* | **≥ 85 % HR + Temp. ≥ 32 °C** *(estrés térmico severo)* |
| **Vibración (`SW-420`)** | `No detectada` | **Detectada** *(golpe / movimiento)* | **Detectada + alerta del nodo** *(posible derrumbe)* |

> Si necesitas probar alertas más rápido durante una demostración en aula, puedes bajar temporalmente los límites desde el botón **Historial** sin modificar el código.
