/* ==========================================================================
   MINEGUARD · Lógica del Panel Web (Web Serial USB 115200 + Simulación)
   Umbrales de riesgo realistas (D.S. 024-2016-EM Perú + detectores multigás):
     - Metano (CH4 · MQ-4):
         * Normal:  < 5000 ppm (< 10% LEL)
         * Naranja: >= 5000 ppm (0.5% vol = 10% LEL · alarma baja / ventilar)
         * Rojo:    >= 10000 ppm (1.0% vol = 20% LEL · riesgo explosivo / evacuar)
     - Monóxido de carbono (CO · MQ-7):
         * Normal:  < 25 ppm
         * Naranja: >= 25 ppm (TWA 8 h · Anexo 15 D.S. 024-2016-EM)
         * Rojo:    >= 100 ppm (riesgo agudo de intoxicación / evacuación inmediata)
     - Temperatura (DHT11):
         * Normal:  < 32 °C
         * Naranja: >= 32 °C (estrés térmico)
         * Rojo:    >= 38 °C (riesgo de golpe de calor)
     - Humedad relativa (DHT11):
         * Normal:  < 85 % HR
         * Naranja: >= 85 % HR (humedad elevada / condensación)
         * Rojo:    >= 85 % HR combinado con Temp >= 32 °C (estrés térmico severo)
     - Vibración (SW-420):
         * Naranja: Vibración detectada (1)
         * Rojo:    Vibración detectada junto con alerta crítica del nodo (alerta = 1)

   Formato JSON esperado desde ESP32 #2 (Receptor LoRa 433 MHz):
     {"ch4":120,"co":8,"temp":26.4,"hum":64,"vib":0,"alerta":0,"rssi":-64}
   ========================================================================== */

(() => {
  const MAX_POINTS = 30;
  const MAX_HISTORY = 250;

  // Configuración de cada variable para la gráfica
  const METRICS = {
    ch4: {
      label: "Metano (ppm)",
      unit: "ppm",
      minY: 0,
      defaultMaxY: 200,
      stepY: 50,
      decimals: 0,
    },
    co: {
      label: "Monóxido de carbono (ppm)",
      unit: "ppm",
      minY: 0,
      defaultMaxY: 120,
      stepY: 25,
      decimals: 0,
    },
    temp: {
      label: "Temperatura (°C)",
      unit: "°C",
      minY: 10,
      defaultMaxY: 45,
      stepY: 10,
      decimals: 1,
    },
    hum: {
      label: "Humedad relativa (% HR)",
      unit: "% HR",
      minY: 0,
      defaultMaxY: 100,
      stepY: 25,
      decimals: 0,
    },
  };

  // Colores de la curva según el nivel de riesgo de la variable seleccionada
  const CHART_THEME = {
    ok:     { line: "#196882", fillTop: "rgba(25, 104, 130, 0.22)", fillBot: "rgba(25, 104, 130, 0.01)" },
    warn:   { line: "#ea580c", fillTop: "rgba(249, 115, 22, 0.26)", fillBot: "rgba(249, 115, 22, 0.02)" },
    danger: { line: "#dc2626", fillTop: "rgba(220, 38, 38, 0.28)",  fillBot: "rgba(220, 38, 38, 0.02)" },
  };

  // Estado principal
  const state = {
    mode: "demo", // "demo" | "sim" | "usb"
    selectedMetric: "ch4",
    simTimer: null,
    usbPort: null,
    usbReader: null,
    usbConnected: false,
    lastPacketAt: null,
    watchdogTimer: null,
    testAlertToggle: false, // alterna prueba Naranja <-> Rojo intenso
    // Umbrales realistas (warn = Naranja, danger = Rojo intenso)
    thresholds: {
      ch4:  { warn: 5000, danger: 10000 }, // ppm (10% LEL / 20% LEL · minería)
      co:   { warn: 25,   danger: 100   }, // ppm (TWA D.S. 024-2016-EM / peligro agudo)
      temp: { warn: 32,   danger: 38    }, // °C  (estrés térmico / golpe de calor)
      hum:  { warn: 85,   danger: null  }, // %HR (solo naranja sola; rojo si Temp >= 32 °C)
    },
    soundEnabled: true,
    // Serie inicial ilustrativa (idéntica a la vista de referencia)
    series: [
      { time: "10:00", ch4: 82,  co: 6, temp: 25.8, hum: 62, vib: 0, rssi: -68 },
      { time: "10:03", ch4: 91,  co: 7, temp: 25.9, hum: 63, vib: 0, rssi: -67 },
      { time: "10:06", ch4: 89,  co: 7, temp: 26.0, hum: 63, vib: 0, rssi: -66 },
      { time: "10:10", ch4: 105, co: 8, temp: 26.1, hum: 64, vib: 0, rssi: -65 },
      { time: "10:12", ch4: 99,  co: 7, temp: 26.1, hum: 63, vib: 0, rssi: -67 },
      { time: "10:15", ch4: 111, co: 9, temp: 26.2, hum: 64, vib: 0, rssi: -64 },
      { time: "10:18", ch4: 103, co: 8, temp: 26.2, hum: 65, vib: 0, rssi: -66 },
      { time: "10:20", ch4: 115, co: 9, temp: 26.3, hum: 64, vib: 0, rssi: -65 },
      { time: "10:24", ch4: 110, co: 8, temp: 26.3, hum: 64, vib: 1, rssi: -64 },
      { time: "10:26", ch4: 128, co: 9, temp: 26.5, hum: 65, vib: 0, rssi: -63 },
      { time: "10:28", ch4: 120, co: 8, temp: 26.4, hum: 64, vib: 0, rssi: -64 },
      { time: "10:30", ch4: 120, co: 8, temp: 26.4, hum: 64, vib: 0, rssi: -64 },
    ],
    history: [
      {
        time: "10:24:00",
        source: "Demo",
        ch4: 110,
        co: 8,
        temp: 26.3,
        hum: 64,
        vib: 1,
        rssi: -64,
        level: "warn",
        statusText: "Evento de vibración",
      },
      {
        time: "10:30:00",
        source: "Demo",
        ch4: 120,
        co: 8,
        temp: 26.4,
        hum: 64,
        vib: 0,
        rssi: -64,
        level: "ok",
        statusText: "Normal",
      },
    ],
    chartPointsMeta: [],
  };

  // Referencias al DOM
  const el = {
    modeBadge: document.getElementById("modeBadge"),
    btnUsb: document.getElementById("btnUsb"),
    btnUsbText: document.getElementById("btnUsbText"),
    btnHistory: document.getElementById("btnHistory"),
    btnSim: document.getElementById("btnSim"),
    btnSimIcon: document.getElementById("btnSimIcon"),
    btnSimText: document.getElementById("btnSimText"),

    cardCh4: document.getElementById("cardCh4"),
    cardCo: document.getElementById("cardCo"),
    cardTemp: document.getElementById("cardTemp"),
    cardHum: document.getElementById("cardHum"),
    cardVib: document.getElementById("cardVib"),

    valCh4: document.getElementById("valCh4"),
    valCo: document.getElementById("valCo"),
    valTemp: document.getElementById("valTemp"),
    valHum: document.getElementById("valHum"),
    valVib: document.getElementById("valVib"),

    chartSubtitle: document.getElementById("chartSubtitle"),
    chartLegendText: document.getElementById("chartLegendText"),
    legendDot: document.querySelector(".legend-dot"),
    canvas: document.getElementById("readingsChart"),
    tooltip: document.getElementById("chartTooltip"),
    segButtons: document.querySelectorAll(".seg-btn"),

    statusPill: document.getElementById("statusPill"),
    alertBox: document.getElementById("alertBox"),
    alertIcon: document.getElementById("alertIcon"),
    alertTitle: document.getElementById("alertTitle"),
    alertDesc: document.getElementById("alertDesc"),

    loraStatus: document.getElementById("loraStatus"),
    loraDot: document.getElementById("loraDot"),
    loraStatusText: document.getElementById("loraStatusText"),
    nodeDevice: document.getElementById("nodeDevice"),
    nodeReceiver: document.getElementById("nodeReceiver"),
    nodeWeb: document.getElementById("nodeWeb"),
    footerNote: document.getElementById("footerNote"),

    // Modal
    historyModal: document.getElementById("historyModal"),
    btnCloseModal: document.getElementById("btnCloseModal"),
    historyBody: document.getElementById("historyBody"),
    thCh4: document.getElementById("thCh4"),
    thCo: document.getElementById("thCo"),
    thTemp: document.getElementById("thTemp"),
    chkSound: document.getElementById("chkSound"),
    btnTriggerAlert: document.getElementById("btnTriggerAlert"),
    btnClearLog: document.getElementById("btnClearLog"),
    btnExportCsv: document.getElementById("btnExportCsv"),
  };

  // Sincronizar inputs del modal con los umbrales de peligro por defecto
  if (el.thCh4) el.thCh4.value = state.thresholds.ch4.danger;
  if (el.thCo) el.thCo.value = state.thresholds.co.danger;
  if (el.thTemp) el.thTemp.value = state.thresholds.temp.danger;

  // Utilidades de formato
  function formatEsNumber(val, decimals = 0) {
    const num = Number(val);
    if (!Number.isFinite(num)) return "--";
    return num.toFixed(decimals).replace(".", ",");
  }

  function nowHHMM() {
    const d = new Date();
    return d.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false });
  }

  function nowHHMMSS() {
    const d = new Date();
    return d.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  }

  // Nivel de riesgo de una variable: "ok" | "warn" (naranja) | "danger" (rojo intenso)
  function getMetricLevel(metricKey, value, sample = null) {
    const limits = state.thresholds[metricKey];
    if (!limits) return "ok";

    // Humedad sola a temperatura fresca no es emergencia mortal;
    // pasa a rojo intenso solo si se combina con calor (estrés térmico severo)
    if (metricKey === "hum") {
      const tempNow = sample ? Number(sample.temp) || 0 : 0;
      if (value >= limits.warn && tempNow >= state.thresholds.temp.warn) return "danger";
      if (value >= limits.warn) return "warn";
      return "ok";
    }

    if (limits.danger !== null && value >= limits.danger) return "danger";
    if (limits.warn !== null && value >= limits.warn) return "warn";
    return "ok";
  }

  // Alarma sonora ligera con Web Audio API (100% offline)
  function playAlertBeep(isCritical = false) {
    if (!state.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const beep = (start, dur, freq, type) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.09, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      };

      if (isCritical) {
        // Doble tono agudo para rojo intenso (peligro / evacuación)
        beep(now, 0.22, 920, "sawtooth");
        beep(now + 0.27, 0.28, 1080, "sawtooth");
      } else {
        // Un tono moderado para naranja (precaución)
        beep(now, 0.2, 620, "sine");
      }
    } catch {
      // Ignorar si el navegador bloquea audio sin interacción previa
    }
  }

  // Animación secuencial del enlace LoRa al recibir un paquete
  function animateLoraPipeline() {
    const nodes = [el.nodeDevice, el.nodeReceiver, el.nodeWeb];
    nodes.forEach((node, idx) => {
      setTimeout(() => {
        node.classList.add("pulse");
        setTimeout(() => node.classList.remove("pulse"), 320);
      }, idx * 110);
    });
  }

  function applyCardState(card, level) {
    card.classList.remove("state-warning", "state-danger");
    if (level === "warn") card.classList.add("state-warning");
    if (level === "danger") card.classList.add("state-danger");
  }

  // Evaluar los 2 niveles de riesgo (Naranja / Rojo intenso) en las 5 tarjetas
  function evaluateReading(sample, sourceLabel, keepDefaultAlert = false) {
    const ch4 = Math.max(0, Number(sample.ch4) || 0);
    const co = Math.max(0, Number(sample.co) || 0);
    const temp = Number(sample.temp) || 0;
    const hum = Math.min(100, Math.max(0, Number(sample.hum) || 0));
    const vib = Number(sample.vib) ? 1 : 0;
    const hwAlert = Number(sample.alerta) ? 1 : 0;

    // Actualizar valores en las 5 tarjetas
    el.valCh4.textContent = formatEsNumber(ch4, 0);
    el.valCo.textContent = formatEsNumber(co, 0);
    el.valTemp.textContent = formatEsNumber(temp, 1);
    el.valHum.textContent = formatEsNumber(hum, 0);
    el.valVib.textContent = vib ? "Detectada" : "No detectada";

    // Evaluar cada sensor
    const ch4Lvl = getMetricLevel("ch4", ch4, sample);
    const coLvl = getMetricLevel("co", co, sample);
    const tempLvl = getMetricLevel("temp", temp, sample);
    const humLvl = getMetricLevel("hum", hum, sample);
    const vibLvl = vib ? (hwAlert ? "danger" : "warn") : "ok";

    applyCardState(el.cardCh4, ch4Lvl);
    applyCardState(el.cardCo, coLvl);
    applyCardState(el.cardTemp, tempLvl);
    applyCardState(el.cardHum, humLvl);
    applyCardState(el.cardVib, vibLvl);

    const dangerReasons = [];
    const warnReasons = [];

    if (ch4Lvl === "danger") {
      dangerReasons.push(`CH4 crítico (${formatEsNumber(ch4, 0)} ppm · ≥20% LEL)`);
    } else if (ch4Lvl === "warn") {
      warnReasons.push(`CH4 elevado (${formatEsNumber(ch4, 0)} ppm · ≥10% LEL)`);
    }

    if (coLvl === "danger") {
      dangerReasons.push(`CO peligroso (${formatEsNumber(co, 0)} ppm · evacuar)`);
    } else if (coLvl === "warn") {
      warnReasons.push(`CO sobre límite TWA (${formatEsNumber(co, 0)} ppm)`);
    }

    if (tempLvl === "danger") {
      dangerReasons.push(`Temp. crítica (${formatEsNumber(temp, 1)} °C · golpe de calor)`);
    } else if (tempLvl === "warn") {
      warnReasons.push(`Temp. elevada (${formatEsNumber(temp, 1)} °C · estrés térmico)`);
    }

    if (humLvl === "danger") {
      dangerReasons.push(`Estrés térmico severo (${formatEsNumber(hum, 0)} % HR + ${formatEsNumber(temp, 1)} °C)`);
    } else if (humLvl === "warn") {
      warnReasons.push(`Humedad elevada (${formatEsNumber(hum, 0)} % HR)`);
    }

    if (vib) {
      if (vibLvl === "danger") dangerReasons.push("Vibración crítica");
      else warnReasons.push("Evento de vibración");
    }

    if (hwAlert && dangerReasons.length === 0) {
      dangerReasons.push("Alarma activada por el nodo");
    }

    let globalLevel = "ok";
    if (dangerReasons.length > 0) globalLevel = "danger";
    else if (warnReasons.length > 0) globalLevel = "warn";

    const allReasons = [...dangerReasons, ...warnReasons];

    // Actualizar caja de alerta y badges visuales
    if (keepDefaultAlert) {
      setAlertBox("demo", "!", "Evento de vibración", "10:24 · Ejemplo de alerta registrada.");
    } else {
      const hhmm = sample.time || nowHHMM();

      if (globalLevel === "danger") {
        setAlertBox("danger", "!", "PELIGRO CRÍTICO — Evacuación requerida", `${hhmm} · ${allReasons.join(" · ")}.`);
        el.statusPill.className = "status-pill pill-danger";
        el.statusPill.textContent = "PELIGRO";
        el.modeBadge.className = "mode-badge mode-alert";
        el.modeBadge.textContent = state.mode === "usb" ? "PELIGRO · LORA 433 MHZ" : "PELIGRO · SIMULACIÓN";
        playAlertBeep(true);
      } else if (globalLevel === "warn") {
        const title = vib && allReasons.length === 1
          ? "Precaución: Evento de vibración"
          : "Precaución — Revisar ventilación / entorno";
        setAlertBox("warning", "!", title, `${hhmm} · ${allReasons.join(" · ")}.`);
        el.statusPill.className = "status-pill pill-warn";
        el.statusPill.textContent = "PRECAUCIÓN";
        el.modeBadge.className = "mode-badge mode-warn";
        el.modeBadge.textContent = state.mode === "usb" ? "PRECAUCIÓN · USB" : "PRECAUCIÓN · DEMO";
        playAlertBeep(false);
      } else {
        setAlertBox("ok", "✓", "Parámetros dentro de rango seguro", `${hhmm} · Sin alertas activas (${sourceLabel}).`);
        if (state.mode === "usb") {
          el.statusPill.className = "status-pill pill-live";
          el.statusPill.textContent = "EN VIVO";
          el.modeBadge.className = "mode-badge mode-live";
          el.modeBadge.textContent = "EN VIVO · LORA 433 MHZ";
        } else {
          el.statusPill.className = "status-pill pill-sim";
          el.statusPill.textContent = "SIMULADO";
          el.modeBadge.className = "mode-badge mode-demo";
          el.modeBadge.textContent = "MODO DEMOSTRACIÓN";
        }
      }
    }

    return {
      level: globalLevel,
      statusText: allReasons.length ? allReasons.join(" + ") : "Normal",
    };
  }

  function setAlertBox(type, icon, title, desc) {
    el.alertBox.className = `alert-box alert-${type}`;
    el.alertIcon.textContent = icon;
    el.alertTitle.textContent = title;
    el.alertDesc.textContent = desc;
  }

  function pushReading(raw, sourceLabel) {
    const timeLabel = nowHHMM();
    const timeFull = nowHHMMSS();
    const point = {
      time: timeLabel,
      ch4: Math.max(0, Number(raw.ch4) || 0),
      co: Math.max(0, Number(raw.co) || 0),
      temp: Number(raw.temp) || 0,
      hum: Math.min(100, Math.max(0, Number(raw.hum) || 0)),
      vib: Number(raw.vib) ? 1 : 0,
      alerta: Number(raw.alerta) ? 1 : 0,
      rssi: raw.rssi !== undefined ? Number(raw.rssi) : null,
    };

    state.series.push(point);
    if (state.series.length > MAX_POINTS) {
      state.series.shift();
    }

    const evalRes = evaluateReading(point, sourceLabel, false);

    state.history.unshift({
      time: timeFull,
      source: sourceLabel,
      ch4: point.ch4,
      co: point.co,
      temp: point.temp,
      hum: point.hum,
      vib: point.vib,
      rssi: point.rssi,
      level: evalRes.level,
      statusText: evalRes.statusText,
    });
    if (state.history.length > MAX_HISTORY) {
      state.history.pop();
    }

    // Actualizar estado LoRa con RSSI si viene en el paquete
    if (state.mode === "usb") {
      state.lastPacketAt = Date.now();
      const rssiTxt = point.rssi !== null && Number.isFinite(point.rssi)
        ? `Conectado (${point.rssi} dBm)`
        : "Conectado (USB)";
      setLoraIndicator(evalRes.level === "danger" ? "red" : "green", rssiTxt);
    }

    animateLoraPipeline();
    drawChart();
    if (!el.historyModal.hidden) {
      renderHistoryTable();
    }
  }

  function setLoraIndicator(color, text) {
    el.loraDot.className = `status-dot dot-${color}`;
    el.loraStatusText.textContent = text;
    el.loraStatus.classList.toggle("is-offline", color === "gray");
  }

  // =========================================================================
  // Gráfica Canvas de alta resolución (cambia a naranja/rojo según el riesgo)
  // =========================================================================
  function drawChart() {
    const canvas = el.canvas;
    const rect = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(280, Math.floor(rect.width));
    const height = Math.max(150, Math.floor(rect.height));
    const dpr = window.devicePixelRatio || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const metricKey = state.selectedMetric;
    const cfg = METRICS[metricKey];
    el.chartLegendText.textContent = cfg.label;

    const latestPoint = state.series.length ? state.series[state.series.length - 1] : null;
    const latestVal = latestPoint ? latestPoint[metricKey] : 0;
    const metricLvl = getMetricLevel(metricKey, latestVal, latestPoint);
    const theme = CHART_THEME[metricLvl];
    if (el.legendDot) el.legendDot.style.backgroundColor = theme.line;

    const pad = { top: 14, right: 16, bottom: 28, left: 46 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const values = state.series.map((d) => d[metricKey]);
    const dataMax = Math.max(...values, cfg.defaultMaxY);
    const dynamicStep = dataMax > 2000 ? 2500 : dataMax > 500 ? 500 : cfg.stepY;
    const maxY = Math.ceil(dataMax / dynamicStep) * dynamicStep;
    const minY = cfg.minY;
    const rangeY = Math.max(1, maxY - minY);

    // Líneas horizontales y etiquetas del eje Y
    ctx.font = "500 11px Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const val = minY + (rangeY * i) / ticks;
      const y = pad.top + plotH - (plotH * i) / ticks;

      ctx.strokeStyle = i === 0 ? "#dde4ec" : "#edf1f6";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, Math.round(y) + 0.5);
      ctx.lineTo(pad.left + plotW, Math.round(y) + 0.5);
      ctx.stroke();

      ctx.fillStyle = "#8a99aa";
      ctx.fillText(Math.round(val).toString(), pad.left - 8, y);
    }

    if (state.series.length === 0) return;

    // Líneas guía punteadas de umbral Naranja / Rojo si caen en la escala visible
    const limits = state.thresholds[metricKey];
    if (limits) {
      const drawLimitLine = (limitVal, color) => {
        if (limitVal === null || limitVal <= minY || limitVal > maxY) return;
        const y = pad.top + plotH - ((limitVal - minY) / rangeY) * plotH;
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();
        ctx.restore();
      };
      drawLimitLine(limits.warn, "rgba(249, 115, 22, 0.6)");
      drawLimitLine(limits.danger, "rgba(220, 38, 38, 0.7)");
    }

    // Coordenadas de los puntos
    const count = state.series.length;
    const coords = state.series.map((d, idx) => {
      const x = count === 1
        ? pad.left + plotW
        : pad.left + (plotW * idx) / (count - 1);
      const normY = (d[metricKey] - minY) / rangeY;
      const y = pad.top + plotH - Math.min(1, Math.max(0, normY)) * plotH;
      return { x, y, item: d };
    });

    state.chartPointsMeta = coords;

    // Área con degradado suave debajo de la línea
    const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
    grad.addColorStop(0, theme.fillTop);
    grad.addColorStop(1, theme.fillBot);

    ctx.beginPath();
    ctx.moveTo(coords[0].x, pad.top + plotH);
    coords.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(coords[coords.length - 1].x, pad.top + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Línea principal
    ctx.beginPath();
    coords.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();

    // Punto final resaltado
    const last = coords[coords.length - 1];
    ctx.beginPath();
    ctx.arc(last.x, last.y, 4.3, 0, Math.PI * 2);
    ctx.fillStyle = theme.line;
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Etiquetas del eje X (4 marcas distribuidas)
    ctx.fillStyle = "#8a99aa";
    ctx.textBaseline = "top";
    const xTickIndices = count <= 4
      ? coords.map((_, i) => i)
      : [0, Math.floor((count - 1) / 3), Math.floor(((count - 1) * 2) / 3), count - 1];

    const uniqueIndices = [...new Set(xTickIndices)];
    uniqueIndices.forEach((idx, pos) => {
      const p = coords[idx];
      if (pos === 0) ctx.textAlign = "left";
      else if (pos === uniqueIndices.length - 1) ctx.textAlign = "right";
      else ctx.textAlign = "center";
      ctx.fillText(p.item.time, p.x, pad.top + plotH + 9);
    });
  }

  // Tooltip al pasar el cursor sobre la gráfica
  el.canvas.addEventListener("mousemove", (evt) => {
    if (!state.chartPointsMeta.length) return;
    const rect = el.canvas.getBoundingClientRect();
    const mx = evt.clientX - rect.left;

    let closest = null;
    let bestDist = Infinity;
    for (const p of state.chartPointsMeta) {
      const d = Math.abs(p.x - mx);
      if (d < bestDist) {
        bestDist = d;
        closest = p;
      }
    }

    if (closest && bestDist < 28) {
      const cfg = METRICS[state.selectedMetric];
      const valStr = formatEsNumber(closest.item[state.selectedMetric], cfg.decimals);
      el.tooltip.textContent = `${closest.item.time} · ${valStr} ${cfg.unit}`;
      el.tooltip.style.left = `${closest.x}px`;
      el.tooltip.style.top = `${closest.y}px`;
      el.tooltip.hidden = false;
    } else {
      el.tooltip.hidden = true;
    }
  });

  el.canvas.addEventListener("mouseleave", () => {
    el.tooltip.hidden = true;
  });

  // Selector de variable en la gráfica
  el.segButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      el.segButtons.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      state.selectedMetric = btn.dataset.metric;
      drawChart();
    });
  });

  // =========================================================================
  // Modo Simulación (ciclos normales + picos realistas Naranja y Rojo intenso)
  // =========================================================================
  function startSimulation() {
    if (state.usbConnected) {
      disconnectUsb();
    }
    state.mode = "sim";
    el.btnSim.classList.add("is-active");
    el.btnSimIcon.innerHTML = "&#9632;";
    el.btnSimText.textContent = "Detener simulación";
    el.chartSubtitle.textContent = "Últimas lecturas · simulación en tiempo real";
    setLoraIndicator("green", "Conectado (demo)");

    let simTick = 0;
    const generateTick = () => {
      simTick += 1;
      const last = state.series[state.series.length - 1] || { ch4: 120, co: 8, temp: 26.4, hum: 64 };
      let ch4 = Math.max(80, Math.min(350, Math.round(last.ch4 + (Math.random() - 0.48) * 30)));
      let co = Math.max(3, Math.min(18, Math.round(last.co + (Math.random() - 0.5) * 3)));
      let temp = Number(Math.max(22, Math.min(29.5, last.temp + (Math.random() - 0.5) * 0.4)).toFixed(1));
      let hum = Math.max(52, Math.min(76, Math.round(last.hum + (Math.random() - 0.5) * 2)));
      let vib = 0;
      let alerta = 0;

      // Ciclo 5: escenario NARANJA (CH4 ~12% LEL, CO ~32 ppm TWA, vibración puntual)
      if (simTick % 12 === 5) {
        ch4 = Math.round(state.thresholds.ch4.warn * 1.15);
        co = Math.round(state.thresholds.co.warn * 1.28);
        temp = Number((state.thresholds.temp.warn + 1.0).toFixed(1));
        vib = 1;
      // Ciclo 10: escenario ROJO INTENSO (CH4 >= 20% LEL, CO >= 100 ppm, golpe de calor)
      } else if (simTick % 12 === 10) {
        ch4 = Math.round(state.thresholds.ch4.danger * 1.12);
        co = Math.round(state.thresholds.co.danger * 1.2);
        temp = Number((state.thresholds.temp.danger + 1.2).toFixed(1));
        hum = 87;
        alerta = 1;
      } else if (simTick % 12 === 6 || simTick % 12 === 11) {
        // Retorno a condiciones normales tras ventilación
        ch4 = 140;
        co = 9;
        temp = 26.8;
        hum = 65;
      }

      const rssi = -60 - Math.floor(Math.random() * 14);
      pushReading({ ch4, co, temp, hum, vib, alerta, rssi }, "Simulación");
    };

    generateTick();
    state.simTimer = setInterval(generateTick, 1800);
  }

  function stopSimulation() {
    if (state.simTimer) {
      clearInterval(state.simTimer);
      state.simTimer = null;
    }
    el.btnSim.classList.remove("is-active");
    el.btnSimIcon.innerHTML = "&#9654;";
    el.btnSimText.textContent = "Iniciar simulación";
    if (!state.usbConnected) {
      state.mode = "demo";
      el.chartSubtitle.textContent = "Últimos 30 minutos · serie de ejemplo";
    }
  }

  el.btnSim.addEventListener("click", () => {
    if (state.simTimer) stopSimulation();
    else startSimulation();
  });

  // =========================================================================
  // Conexión USB real con Web Serial API (ESP32 #2 Receptor LoRa 433 MHz)
  // =========================================================================
  async function connectUsb() {
    if (window.location.protocol === "file:") {
      alert(
        "Chrome/Edge bloquea el acceso USB cuando abres el archivo directamente (file://).\n\nAbre el panel usando doble clic en 'abrir_mineguard.bat' (Windows) o './abrir_mineguard.sh' (Linux/Mac) para abrirlo en http://localhost:8000 (funciona 100 % sin internet)."
      );
      return;
    }

    if (!("serial" in navigator)) {
      alert(
        "Tu navegador no soporta Web Serial API.\n\nAbre http://localhost:8000 en Google Chrome o Microsoft Edge desde tu laptop para conectar el receptor ESP32 por USB."
      );
      return;
    }

    try {
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: 115200 });

      stopSimulation();
      state.usbPort = port;
      state.usbConnected = true;
      state.mode = "usb";
      state.lastPacketAt = null;
      state.series = [];

      el.btnUsb.classList.add("is-connected");
      el.btnUsbText.textContent = "Desconectar USB";
      el.modeBadge.className = "mode-badge mode-live";
      el.modeBadge.textContent = "EN VIVO · LORA 433 MHZ";
      el.statusPill.className = "status-pill pill-live";
      el.statusPill.textContent = "EN VIVO";
      el.chartSubtitle.textContent = "En tiempo real · enlace LoRa 433 MHz (USB)";
      el.footerNote.textContent = " / Recepción directa por USB desde receptor LoRa 433 MHz.";
      setLoraIndicator("amber", "Esperando paquetes LoRa...");
      setAlertBox("ok", "✓", "Receptor USB conectado", `${nowHHMM()} · Esperando señal del dispositivo MG-01.`);
      drawChart();

      // Monitor de tiempo sin señal LoRa (> 10 s sin paquete)
      if (state.watchdogTimer) clearInterval(state.watchdogTimer);
      state.watchdogTimer = setInterval(() => {
        if (!state.usbConnected || !state.lastPacketAt) return;
        const diffSec = Math.floor((Date.now() - state.lastPacketAt) / 1000);
        if (diffSec >= 10) {
          setLoraIndicator("amber", `Sin señal hace ${diffSec} s`);
        }
      }, 2000);

      readUsbLoop(port);
    } catch (err) {
      if (err && err.name !== "NotFoundError") {
        alert(`No se pudo abrir el puerto USB:\n${err.message}`);
      }
    }
  }

  async function readUsbLoop(port) {
    const decoder = new TextDecoderStream();
    const readableClosed = port.readable.pipeTo(decoder.writable).catch(() => {});
    const reader = decoder.readable.getReader();
    state.usbReader = reader;

    let buffer = "";
    try {
      while (state.usbConnected) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value) continue;

        buffer += value;
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("{") || !line.endsWith("}")) continue;
          try {
            const payload = JSON.parse(line);
            if ("ch4" in payload || "co" in payload || "temp" in payload) {
              pushReading(payload, "LoRa USB");
            }
          } catch {
            // Ignorar líneas incompletas o mensajes de depuración del ESP32
          }
        }
      }
    } catch {
      if (state.usbConnected) {
        setLoraIndicator("gray", "USB desconectado");
        setAlertBox("warning", "!", "Conexión USB interrumpida", `${nowHHMM()} · Revisa el cable del receptor ESP32.`);
      }
    } finally {
      try { reader.releaseLock(); } catch {}
      await readableClosed;
    }
  }

  async function disconnectUsb() {
    state.usbConnected = false;
    if (state.watchdogTimer) {
      clearInterval(state.watchdogTimer);
      state.watchdogTimer = null;
    }
    try {
      if (state.usbReader) {
        await state.usbReader.cancel();
        state.usbReader = null;
      }
      if (state.usbPort) {
        await state.usbPort.close();
        state.usbPort = null;
      }
    } catch {}

    state.mode = "demo";
    el.btnUsb.classList.remove("is-connected");
    el.btnUsbText.textContent = "Conectar USB";
    el.modeBadge.className = "mode-badge mode-demo";
    el.modeBadge.textContent = "MODO DEMOSTRACIÓN";
    el.statusPill.className = "status-pill pill-offline";
    el.statusPill.textContent = "DESCONECTADO";
    el.footerNote.textContent = " / Datos ilustrativos, sin calibración ni validación de seguridad.";
    setLoraIndicator("gray", "Desconectado");
  }

  el.btnUsb.addEventListener("click", () => {
    if (state.usbConnected) disconnectUsb();
    else connectUsb();
  });

  // =========================================================================
  // Modal de Historial, Umbrales y Exportación CSV
  // =========================================================================
  function renderHistoryTable() {
    if (!state.history.length) {
      el.historyBody.innerHTML =
        '<tr><td colspan="9" style="text-align:center;color:#8a99aa;padding:24px;">Sin registros todavía.</td></tr>';
      return;
    }

    el.historyBody.innerHTML = state.history
      .map((row) => {
        const tagClass =
          row.level === "danger" ? "tag-danger" : row.level === "warn" ? "tag-warn" : "tag-ok";
        const rssiText = row.rssi !== null && Number.isFinite(row.rssi) ? `${row.rssi} dBm` : "--";
        return `
          <tr>
            <td>${row.time}</td>
            <td>${row.source}</td>
            <td>${formatEsNumber(row.ch4, 0)}</td>
            <td>${formatEsNumber(row.co, 0)}</td>
            <td>${formatEsNumber(row.temp, 1)}</td>
            <td>${formatEsNumber(row.hum, 0)}</td>
            <td>${row.vib ? "Detectada" : "No"}</td>
            <td>${rssiText}</td>
            <td><span class="tag ${tagClass}">${row.statusText}</span></td>
          </tr>
        `;
      })
      .join("");
  }

  el.btnHistory.addEventListener("click", () => {
    renderHistoryTable();
    el.historyModal.hidden = false;
  });

  el.btnCloseModal.addEventListener("click", () => {
    el.historyModal.hidden = true;
  });

  el.historyModal.addEventListener("click", (e) => {
    if (e.target === el.historyModal) el.historyModal.hidden = true;
  });

  // Al editar el límite rojo (peligro) en el modal, el naranja se ajusta proporcionalmente
  el.thCh4.addEventListener("change", () => {
    const danger = Math.max(500, Number(el.thCh4.value) || 10000);
    state.thresholds.ch4 = { warn: Math.round(danger * 0.5), danger }; // 10% LEL / 20% LEL
    drawChart();
  });
  el.thCo.addEventListener("change", () => {
    const danger = Math.max(20, Number(el.thCo.value) || 100);
    state.thresholds.co = { warn: Math.max(10, Math.round(danger * 0.25)), danger }; // 25 / 100 ppm
    drawChart();
  });
  el.thTemp.addEventListener("change", () => {
    const danger = Math.max(25, Number(el.thTemp.value) || 38);
    state.thresholds.temp = { warn: Math.max(20, danger - 6), danger }; // 32 / 38 °C
    drawChart();
  });
  el.chkSound.addEventListener("change", () => {
    state.soundEnabled = el.chkSound.checked;
  });

  // Alterna entre probar Nivel Naranja (precaución real) y Nivel Rojo intenso (peligro real)
  el.btnTriggerAlert.addEventListener("click", () => {
    state.testAlertToggle = !state.testAlertToggle;
    if (state.testAlertToggle) {
      pushReading(
        {
          ch4: Math.round(state.thresholds.ch4.warn * 1.15),
          co: Math.round(state.thresholds.co.warn * 1.4),
          temp: Number((state.thresholds.temp.warn + 1.0).toFixed(1)),
          hum: 82,
          vib: 1,
          alerta: 0,
          rssi: -63,
        },
        "Prueba Naranja"
      );
    } else {
      pushReading(
        {
          ch4: Math.round(state.thresholds.ch4.danger * 1.15),
          co: Math.round(state.thresholds.co.danger * 1.25),
          temp: Number((state.thresholds.temp.danger + 1.5).toFixed(1)),
          hum: 88,
          vib: 1,
          alerta: 1,
          rssi: -61,
        },
        "Prueba Rojo"
      );
    }
  });

  el.btnClearLog.addEventListener("click", () => {
    state.history = [];
    renderHistoryTable();
  });

  el.btnExportCsv.addEventListener("click", () => {
    const header = "Hora,Origen,CH4_ppm,CO_ppm,Temp_C,HR_pct,Vibracion,RSSI_dBm,Estado\n";
    const rows = state.history
      .map((r) =>
        [
          r.time,
          r.source,
          r.ch4,
          r.co,
          r.temp,
          r.hum,
          r.vib ? "Detectada" : "No",
          r.rssi ?? "",
          `"${r.statusText}"`,
        ].join(",")
      )
      .join("\n");

    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mineguard_historial_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Render inicial (fiel a la vista de referencia)
  window.addEventListener("resize", drawChart);
  evaluateReading(state.series[state.series.length - 1], "Demo", true);
  drawChart();
})();
