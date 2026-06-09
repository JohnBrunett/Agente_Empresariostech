/* ==========================================================================
   JAVASCRIPT APP LOGIC - ESCÁNER DE VIABILIDAD VOICE AGENT
   ========================================================================== */

// 1. Questionnaire Database (Fase 0 Escáner de Viabilidad)
const QUESTIONS = [
  {
    id: 1,
    title: "¿Cuál es tu nombre completo?",
    desc: "Para dirigirnos a ti durante el diagnóstico.",
    type: "text",
    agentSpoken: "Hola. Bienvenido al Escáner de Viabilidad de EmpresariosTech. Para comenzar, ¿me podrías decir tu nombre completo?"
  },
  {
    id: 2,
    title: "¿Cuál es tu Cargo o Rol en la empresa?",
    desc: "Por ejemplo: CEO, Director de Operaciones, Administrador.",
    type: "text",
    agentSpoken: "Encantado. ¿Y cuál es tu cargo o rol dentro de la organización?"
  },
  {
    id: 3,
    title: "¿Cuál es el nombre de la empresa?",
    desc: "Nombre comercial o marca de tu negocio.",
    type: "text",
    agentSpoken: "Perfecto. ¿Cuál es el nombre de tu empresa?"
  },
  {
    id: 4,
    title: "El Core de tu Negocio",
    desc: "En una o dos frases, ¿qué vende exactamente tu empresa y quién es tu cliente ideal?",
    type: "text",
    agentSpoken: "Hablemos del core de tu negocio. En una o dos frases, ¿qué vende exactamente tu empresa y quién es tu cliente ideal?"
  },
  {
    id: 5,
    title: "¿Cuántas personas forman el equipo directo?",
    desc: "Personas que toman decisiones o realizan tareas operativas diarias.",
    type: "choice",
    options: ["1 a 5 personas", "6 a 15 personas", "16 a 50 personas", "más de 50 personas"],
    agentSpoken: "Entendido. Para dimensionar el tamaño de la operación, ¿cuántas personas forman el equipo directo que toma decisiones o realiza tareas operativas diarias?"
  },
  {
    id: 6,
    title: "¿Dónde 'vive' tu empresa digitalmente hoy?",
    desc: "Selecciona todas las herramientas que utilicen activamente en el día a día.",
    type: "multiple",
    options: [
      "Google Workspace (Gmail, Drive, Calendar, Docs)",
      "Microsoft 365 (Outlook, Teams, OneDrive, Excel)",
      "Herramientas especializadas (Salesforce, HubSpot, Jira)",
      "Carpetas locales y Hojas de cálculo (Excel local)",
      "Otros sistemas de gestión o CRM personalizados"
    ],
    agentSpoken: "¿Cuál es el ecosistema actual de tu negocio? Es decir, ¿dónde vive digitalmente tu empresa hoy en día?"
  },
  {
    id: 7,
    title: "El Cuello de Botella Crítico",
    desc: "Señala UNA sola tarea administrativa, documental o de gestión que sientes que retrasa a todo el equipo cada semana.",
    type: "text",
    agentSpoken: "Si tuvieras que señalar una sola tarea administrativa, documental o de gestión que sientes que retrasa a todo tu equipo cada semana, ¿cuál sería?"
  },
  {
    id: 8,
    title: "Expectativa de Inteligencia Artificial",
    desc: "¿Qué te gustaría que la IA resolviera o automatizara en tu negocio en los próximos 3 meses?",
    type: "text",
    agentSpoken: "Excelente. Por último, ¿qué expectativa tienes? ¿Qué te gustaría que la Inteligencia Artificial resolviera en tu negocio en los próximos tres meses?"
  }
];

// 2. Application State Management
let currentStepIndex = 0;
const answers = {};
let isRecording = false;
let isAgentSpeaking = false;
let recognition = null;
let speechTimeout = null;
let audioContext = null;
let audioAnalyser = null;
let microphoneStream = null;
let animationFrameId = null;

// Canvas Visualizer setup
const canvas = document.getElementById('waveformCanvas');
const ctx = canvas.getContext('2d');

// DOM Elements
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const timelineSteps = document.getElementById('timelineSteps');
const timelineProgress = document.getElementById('timelineProgress');

const stepBadge = document.getElementById('stepBadge');
const questionTitle = document.getElementById('questionTitle');
const questionDescription = document.getElementById('questionDescription');

const pulseRing = document.getElementById('pulseRing');
const agentIcon = document.getElementById('agentIcon');

const transcriptionStatus = document.getElementById('transcriptionStatus');
const transcriptionPlaceholder = document.getElementById('transcriptionPlaceholder');
const transcriptionText = document.getElementById('transcriptionText');
const transcriptionContainer = document.getElementById('transcriptionContainer');

const optionsContainer = document.getElementById('optionsContainer');
const keyboardWrapper = document.getElementById('keyboardWrapper');
const keyboardToggleBtn = document.getElementById('keyboardToggleBtn');
const keyboardTextarea = document.getElementById('keyboardTextarea');

const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const recordBtn = document.getElementById('recordBtn');

const flowSection = document.getElementById('flowSection');
const reportSection = document.getElementById('reportSection');

// Report DOM Elements
const reportUser = document.getElementById('reportUser');
const reportRole = document.getElementById('reportRole');
const reportCompany = document.getElementById('reportCompany');
const reportTeam = document.getElementById('reportTeam');
const reportEcosystem = document.getElementById('reportEcosystem');
const reportContentView = document.getElementById('reportContentView');
const copyReportBtn = document.getElementById('copyReportBtn');
const copyBtnText = document.getElementById('copyBtnText');
const downloadReportBtn = document.getElementById('downloadReportBtn');
const restartBtn = document.getElementById('restartBtn');

// 3. Initialize Speech Recognition
function initSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    console.warn("SpeechRecognition API not supported in this browser.");
    return false;
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'es-ES';
  recognition.continuous = false; // Stop when user stops talking
  recognition.interimResults = true; // Show results in real-time

  recognition.onstart = () => {
    isRecording = true;
    updateMicRecordingUI(true);
    transcriptionStatus.textContent = "Escuchando tu respuesta...";
    transcriptionPlaceholder.classList.add('hidden');
    
    // Connect Web Audio API visualizer
    connectMicrophoneAnalyser();
  };

  recognition.onresult = (event) => {
    let interimTranscript = '';
    let finalTranscript = '';

    for (let i = event.resultIndex; i < event.results.length; ++i) {
      if (event.results[i].isFinal) {
        finalTranscript += event.results[i][0].transcript;
      } else {
        interimTranscript += event.results[i][0].transcript;
      }
    }

    const currentWords = finalTranscript || interimTranscript;
    transcriptionText.textContent = currentWords;
    keyboardTextarea.value = currentWords;
    
    // Auto-scroll transcript container
    transcriptionContainer.scrollTop = transcriptionContainer.scrollHeight;

    // Check if user answer is complete enough to enable "Next"
    if (currentWords.trim().length > 1) {
      nextBtn.removeAttribute('disabled');
      saveAnswer(currentStepIndex, currentWords.trim());
    }
  };

  recognition.onerror = (event) => {
    console.error("Speech Recognition Error:", event.error);
    if (event.error === 'not-allowed') {
      statusText.textContent = "Acceso al micrófono denegado";
      statusDot.className = "status-indicator-dot"; // remove pulsing
      alert("Para usar el agente de voz, debes permitir el acceso al micrófono. Si prefieres, puedes responder usando el teclado.");
      toggleKeyboardInput(true);
    }
    stopRecording();
  };

  recognition.onend = () => {
    isRecording = false;
    updateMicRecordingUI(false);
    
    // If we have a final transcript, save it
    const finalVal = transcriptionText.textContent.trim();
    if (finalVal) {
      saveAnswer(currentStepIndex, finalVal);
    } else {
      transcriptionPlaceholder.classList.remove('hidden');
      transcriptionStatus.textContent = "En espera";
    }
    
    disconnectMicrophoneStream();
  };

  return true;
}

// 4. State Transitions & Logic
function loadQuestion(index) {
  // Clear timeouts
  if (speechTimeout) clearTimeout(speechTimeout);
  window.speechSynthesis.cancel();
  
  // Update state
  currentStepIndex = index;
  const question = QUESTIONS[index];
  
  // Reset UI elements
  transcriptionText.textContent = answers[index] || "";
  keyboardTextarea.value = answers[index] || "";
  if (answers[index]) {
    transcriptionPlaceholder.classList.add('hidden');
    nextBtn.removeAttribute('disabled');
  } else {
    transcriptionPlaceholder.classList.remove('hidden');
    nextBtn.setAttribute('disabled', 'true');
  }
  
  // Badges and labels
  stepBadge.textContent = `PREGUNTA ${index + 1} DE ${QUESTIONS.length}`;
  questionTitle.textContent = question.title;
  questionDescription.textContent = question.desc;

  // Timeline Dots
  updateTimeline();

  // Navigation Buttons
  if (index === 0) {
    prevBtn.classList.add('hidden');
  } else {
    prevBtn.classList.remove('hidden');
  }

  if (index === QUESTIONS.length - 1) {
    nextBtn.querySelector('span').textContent = "Finalizar";
  } else {
    nextBtn.querySelector('span').textContent = "Siguiente";
  }

  // Handle options display for choices
  optionsContainer.innerHTML = "";
  if (question.type === "choice" || question.type === "multiple") {
    optionsContainer.classList.remove('hidden');
    
    question.options.forEach(opt => {
      const chip = document.createElement('div');
      chip.className = "option-chip";
      
      // Check if selected
      const isSelected = isOptionSelected(index, opt);
      if (isSelected) chip.classList.add('selected');

      chip.innerHTML = `
        <div class="chip-check">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        <span>${opt}</span>
      `;

      chip.addEventListener('click', () => {
        toggleOptionSelection(index, opt, chip);
      });

      optionsContainer.appendChild(chip);
    });
  } else {
    optionsContainer.classList.add('hidden');
  }

  // Agent Voice Speech
  speakAgentText(question.agentSpoken);
}

function speakAgentText(text) {
  isAgentSpeaking = true;
  updateAgentSpeechUI(true);
  transcriptionStatus.textContent = "Agente hablando...";
  
  // Set transcription placeholder to what the agent is saying
  transcriptionText.textContent = "";
  transcriptionPlaceholder.classList.add('hidden');
  
  // Simulate typing effect in transcription area to match spoken text
  let wordIndex = 0;
  const words = text.split(" ");
  transcriptionText.textContent = "";
  
  const typeInterval = setInterval(() => {
    if (wordIndex < words.length && isAgentSpeaking) {
      transcriptionText.textContent += (wordIndex === 0 ? "" : " ") + words[wordIndex];
      wordIndex++;
      transcriptionContainer.scrollTop = transcriptionContainer.scrollHeight;
    } else {
      clearInterval(typeInterval);
    }
  }, 160); // Type roughly at speaking pace

  // Native Speech Synthesis
  if ('speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'es-ES';
    utterance.rate = 1.05; // Slightly faster than default
    utterance.pitch = 0.95; // Slightly deeper, premium warm tone
    
    // Attempt to set a premium spanish voice if available
    const voices = window.speechSynthesis.getVoices();
    const spanishVoice = voices.find(voice => voice.lang.startsWith('es') && voice.name.includes('Google')) ||
                          voices.find(voice => voice.lang.startsWith('es'));
    if (spanishVoice) utterance.voice = spanishVoice;

    utterance.onend = () => {
      clearInterval(typeInterval);
      transcriptionText.textContent = answers[currentStepIndex] || "";
      if (!answers[currentStepIndex]) {
        transcriptionPlaceholder.classList.remove('hidden');
      }
      onAgentSpeechFinished();
    };

    utterance.onerror = (e) => {
      console.warn("Speech Synthesis Error, falling back to simulated speech timer:", e);
      clearInterval(typeInterval);
      // Fallback timer if speech synth fails or gets blocked
      simulateSpeechSynthesisTimer(text);
    };

    window.speechSynthesis.speak(utterance);
  } else {
    // Fallback if SpeechSynthesis is not supported
    simulateSpeechSynthesisTimer(text);
  }
}

function simulateSpeechSynthesisTimer(text) {
  // Read duration estimation (120ms per character is standard human pace)
  const duration = Math.min(Math.max(text.length * 50, 2000), 7000);
  
  speechTimeout = setTimeout(() => {
    onAgentSpeechFinished();
  }, duration);
}

function onAgentSpeechFinished() {
  isAgentSpeaking = false;
  updateAgentSpeechUI(false);
  transcriptionStatus.textContent = "En espera";
  
  // Auto start recording user audio if mic is allowed and supported
  if (recognition && !answers[currentStepIndex]) {
    startRecording();
  }
}

function startRecording() {
  if (isAgentSpeaking) {
    // Stop agent speaking before starting to listen
    window.speechSynthesis.cancel();
    isAgentSpeaking = false;
    updateAgentSpeechUI(false);
  }
  
  if (recognition && !isRecording) {
    try {
      recognition.start();
    } catch (e) {
      console.warn("Recognition already started or error: ", e);
    }
  }
}

function stopRecording() {
  if (recognition && isRecording) {
    recognition.stop();
  }
}

function saveAnswer(stepIdx, val) {
  answers[stepIdx] = val;
  // If choice or multiple, we save a separate structure but sync text representation
  if (QUESTIONS[stepIdx].type === "choice" || QUESTIONS[stepIdx].type === "multiple") {
    // Already saved via options management
  } else {
    nextBtn.removeAttribute('disabled');
  }
}

// Option Selection Logic
function isOptionSelected(stepIdx, opt) {
  const currentAnswer = answers[stepIdx];
  if (!currentAnswer) return false;
  
  if (QUESTIONS[stepIdx].type === "multiple") {
    const arr = Array.isArray(currentAnswer) ? currentAnswer : [currentAnswer];
    return arr.includes(opt);
  }
  
  return currentAnswer === opt;
}

function toggleOptionSelection(stepIdx, opt, chip) {
  const question = QUESTIONS[stepIdx];
  
  if (question.type === "choice") {
    // Remove previous selected class
    const siblings = optionsContainer.querySelectorAll('.option-chip');
    siblings.forEach(s => s.classList.remove('selected'));
    
    chip.classList.add('selected');
    answers[stepIdx] = opt;
    transcriptionText.textContent = `Seleccionado: ${opt}`;
    keyboardTextarea.value = opt;
    nextBtn.removeAttribute('disabled');
    
    // Settle dynamic display
    transcriptionPlaceholder.classList.add('hidden');
    
    // Auto proceed to next question after small delay for choices
    setTimeout(() => {
      handleNext();
    }, 600);

  } else if (question.type === "multiple") {
    let arr = answers[stepIdx] || [];
    if (!Array.isArray(arr)) {
      arr = arr ? [arr] : [];
    }

    if (arr.includes(opt)) {
      arr = arr.filter(item => item !== opt);
      chip.classList.remove('selected');
    } else {
      arr.push(opt);
      chip.classList.add('selected');
    }
    
    answers[stepIdx] = arr;
    
    if (arr.length > 0) {
      transcriptionText.textContent = `Seleccionados: ${arr.join(", ")}`;
      keyboardTextarea.value = arr.join(", ");
      transcriptionPlaceholder.classList.add('hidden');
      nextBtn.removeAttribute('disabled');
    } else {
      transcriptionText.textContent = "";
      transcriptionPlaceholder.classList.remove('hidden');
      nextBtn.setAttribute('disabled', 'true');
    }
  }
}

// 5. UI Updates
function updateTimeline() {
  timelineSteps.innerHTML = "";
  
  const stepCount = QUESTIONS.length;
  const progressPercent = (currentStepIndex / (stepCount - 1)) * 100;
  timelineProgress.style.width = `${progressPercent}%`;

  for (let i = 0; i < stepCount; i++) {
    const dot = document.createElement('div');
    dot.className = "timeline-step-dot";
    
    if (i < currentStepIndex) {
      dot.classList.add('completed');
    } else if (i === currentStepIndex) {
      dot.classList.add('active');
    }

    dot.innerHTML = `<div class="timeline-step-dot-inner"></div>`;
    
    // Allow jumping to completed or previous steps
    dot.addEventListener('click', () => {
      if (i <= currentStepIndex || answers[i - 1] !== undefined) {
        loadQuestion(i);
      }
    });

    timelineSteps.appendChild(dot);
  }
}

function updateAgentSpeechUI(speaking) {
  if (speaking) {
    pulseRing.className = "pulse-outer-ring speaking";
    statusDot.className = "status-indicator-dot pulsing";
    statusText.textContent = "Agente Hablando";
  } else {
    pulseRing.className = "pulse-outer-ring";
    statusDot.className = "status-indicator-dot";
    statusText.textContent = "Agente Conectado";
  }
}

function updateMicRecordingUI(recording) {
  if (recording) {
    recordBtn.classList.add('recording');
    pulseRing.className = "pulse-outer-ring listening";
    statusDot.className = "status-indicator-dot active";
    statusText.textContent = "Escuchando...";
  } else {
    recordBtn.classList.remove('recording');
    pulseRing.className = "pulse-outer-ring";
    statusDot.className = "status-indicator-dot";
    statusText.textContent = "Agente Conectado";
  }
}

function toggleKeyboardInput(forceOpen = false) {
  const isExpanded = keyboardWrapper.classList.contains('expanded');
  
  if (isExpanded && !forceOpen) {
    keyboardWrapper.classList.remove('expanded');
    keyboardToggleBtn.querySelector('span').textContent = "Escribir respuesta con el teclado";
  } else {
    keyboardWrapper.classList.add('expanded');
    keyboardToggleBtn.querySelector('span').textContent = "Ocultar teclado";
    // Sync text
    keyboardTextarea.value = transcriptionText.textContent;
    // Focus textarea
    setTimeout(() => {
      keyboardTextarea.focus();
    }, 300);
  }
}

// 6. Navigation Event Handlers
function handlePrev() {
  if (currentStepIndex > 0) {
    loadQuestion(currentStepIndex - 1);
  }
}

function handleNext() {
  stopRecording();
  
  // Save typed text if keyboard was open
  if (keyboardWrapper.classList.contains('expanded')) {
    const typedVal = keyboardTextarea.value.trim();
    if (typedVal) {
      saveAnswer(currentStepIndex, typedVal);
    }
  }

  // Navigate
  if (currentStepIndex < QUESTIONS.length - 1) {
    loadQuestion(currentStepIndex + 1);
  } else {
    // End of questionnaire: Generate report!
    finishQuestionnaire();
  }
}

function finishQuestionnaire() {
  flowSection.classList.add('hidden');
  reportSection.classList.remove('hidden');
  
  // Set headers
  statusText.textContent = "Radiografía Completada";
  statusDot.className = "status-indicator-dot active";
  
  // 1. Populate metadata cards
  reportUser.textContent = answers[0] || "No especificado";
  reportRole.textContent = answers[1] || "No especificado";
  reportCompany.textContent = answers[2] || "No especificado";
  reportTeam.textContent = answers[4] || "No especificado";
  
  // Ecosystem List formatting
  reportEcosystem.innerHTML = "";
  let ecosystems = answers[5] || [];
  if (!Array.isArray(ecosystems)) {
    ecosystems = ecosystems ? [ecosystems] : ["Ninguno"];
  }
  
  ecosystems.forEach(eco => {
    const li = document.createElement('li');
    li.className = "ecosystem-list-item";
    li.innerHTML = `
      <svg class="ecosystem-icon icon-sm" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"/>
      </svg>
      <span>${eco}</span>
    `;
    reportEcosystem.appendChild(li);
  });

  // 2. Generate and Render Markdown report
  const markdownContent = generateReportMarkdown();
  renderReportPreview(markdownContent);
}

// 7. Report Generator (Markdown Template)
function generateReportMarkdown() {
  const dateStr = new Date().toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const userName = answers[0] || "Cliente";
  const userRole = answers[1] || "Responsable";
  const companyName = answers[2] || "Empresa";
  const coreBusiness = answers[3] || "No detallado";
  const teamSize = answers[4] || "No especificado";
  
  let ecosystems = answers[5] || [];
  if (!Array.isArray(ecosystems)) ecosystems = ecosystems ? [ecosystems] : [];
  const ecosystemStr = ecosystems.length > 0 ? ecosystems.map(e => `- ${e}`).join("\n") : "- Ninguno especificado";
  
  const bottleneck = answers[6] || "No detallado";
  const expectations = answers[7] || "No detalladas";

  // Generate automated AI recommendation paragraphs based on bottleneck details
  let aiRecommendations = "";
  const bnLower = bottleneck.toLowerCase();
  
  if (bnLower.includes("factura") || bnLower.includes("presupuesto") || bnLower.includes("contabilidad") || bnLower.includes("iva")) {
    aiRecommendations = `
### Propuesta de Automatización: Finanzas y Documentos IA
- **Implementación de Agente Documental**: Configuración de un procesador OCR inteligente con LLM (ej. GPT-4o o Claude) capaz de leer presupuestos, extraer conceptos y auto-rellenar facturas en tu software contable actual.
- **Automatización de Alertas**: Conexión de tu Google Drive/Workspace con Make.com para registrar automáticamente cada factura entrante en una hoja de control y enviar un resumen semanal por email al asesor contable.
`;
  } else if (bnLower.includes("cliente") || bnLower.includes("ventas") || bnLower.includes("prospección") || bnLower.includes("linkedin") || bnLower.includes("correo")) {
    aiRecommendations = `
### Propuesta de Automatización: CRM y Lead Gen IA
- **Agente de Prospección LinkedIn**: Automatización de búsqueda de contactos con perfiles optimizados mediante Phantombuster o Clay, utilizando ChatGPT para redactar enfoques y correos en frío hiper-personalizados.
- **Agente de Calificación de Clientes**: Implementación de un asistente conversacional (por WhatsApp o Web) que realice la calificación previa (Fase 1) antes de agendar una llamada directa contigo.
`;
  } else if (bnLower.includes("contenido") || bnLower.includes("redes") || bnLower.includes("marketing")) {
    aiRecommendations = `
### Propuesta de Automatización: Generación de Contenido IA
- **Calendario Editorial Autónomo**: Conexión de un tablero en Notion con Make y APIs de IA para generar ideas, borradores de copys y propuestas de imágenes a partir de noticias relevantes del sector.
- **Reutilización de Contenido**: Un script autónomo que tome transcripciones de tus reuniones o vídeos anteriores y los convierta en hilos de Twitter, posts para LinkedIn y guiones cortos de vídeo.
`;
  } else {
    aiRecommendations = `
### Propuesta de Automatización: Asistente Operativo IA
- **Agente de Gestión del Conocimiento**: Creación de una base de datos de conocimiento interna (en Notion o local) conectada a un chatbot privado. Permitirá buscar información del negocio de forma inmediata y redactar correos tipo para clientes.
- **Flujos de Clasificación de Emails**: Automatización en la bandeja de entrada para categorizar correos entrantes de clientes, redactar borradores automáticos basados en tus respuestas típicas y alertar sobre tareas críticas.
`;
  }

  return `# Radiografía de Negocio (Fase 0)
*Generada por el Asistente de Viabilidad de EmpresariosTech*

**Fecha de Diagnóstico**: ${dateStr}
**Organización**: ${companyName}
**Contacto**: ${userName} (${userRole})
**Tamaño del Equipo**: ${teamSize}

---

## 1. Core del Negocio
> ${coreBusiness}

---

## 2. Ecosistema Digital Actual
Actualmente, las operaciones del negocio corren sobre:
${ecosystemStr}

---

## 3. Cuello de Botella Crítico (Retraso Semanal)
La tarea administrativa o documental que mayor fricción y retraso genera en el equipo es:
> **"${bottleneck}"**

---

## 4. Oportunidades de Automatización & IA
La expectativa del cliente a 3 meses es resolver:
> *"${expectations}"*

${aiRecommendations}

---

## 5. Próximos Pasos (Fase 1)
1. **Validación Técnica**: Analizar la compatibilidad de APIs del software actual de la empresa para la propuesta de automatización.
2. **Reunión de Diagnóstico Completa**: Agendar los 45 minutos de consultoría estratégica para repasar esta radiografía y detallar el mapa de ruta de implementación.
`;
}

function renderReportPreview(markdown) {
  // Simple markdown-to-HTML formatter for the preview box
  let html = markdown
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^> \*\*(.*)\*\*/gim, '<blockquote><strong>$1</strong></blockquote>')
    .replace(/^> \*(.*)\*/gim, '<blockquote><em>$1</em></blockquote>')
    .replace(/^> (.*$)/gim, '<blockquote>$1</blockquote>')
    .replace(/^\- (.*$)/gim, '<li>$1</li>')
    .replace(/\n\n/g, '<br>')
    .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
    .replace(/\*(.*)\*/gim, '<em>$1</em>');
  
  // Wrap li elements in ul
  html = html.replace(/(<li>.*<\/li>)/gim, '<ul>$1</ul>');
  // Clean multiple nested uls
  html = html.replace(/<\/ul>\s*<ul>/g, '');

  reportContentView.innerHTML = html;
}

// 8. Visualizer Canvas Animations
function startVisualizerAnimation() {
  let offset = 0;
  
  function draw() {
    animationFrameId = requestAnimationFrame(draw);
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const width = canvas.width;
    const height = canvas.height;
    
    // Set line styles
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    
    if (isRecording && audioAnalyser) {
      // Real microphone data visualizer
      const bufferLength = audioAnalyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      audioAnalyser.getByteTimeDomainData(dataArray);
      
      ctx.strokeStyle = `rgba(0, 242, 254, 0.6)`;
      ctx.beginPath();
      
      const sliceWidth = width / bufferLength;
      let x = 0;
      
      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0; // Normalized between 0 and 2
        const y = (v * height) / 2;
        
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        
        x += sliceWidth;
      }
      
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      
    } else {
      // Idle / Speaking simulated sine wave
      const waveCount = isAgentSpeaking ? 3 : 1;
      const speed = isAgentSpeaking ? 0.08 : 0.02;
      const amplitude = isAgentSpeaking ? 18 : 6;
      const frequency = isAgentSpeaking ? 0.04 : 0.015;
      
      offset += speed;
      
      for (let w = 0; w < waveCount; w++) {
        // Shift colors and amplitude for nested waves
        const amp = amplitude - (w * 4);
        const freq = frequency + (w * 0.005);
        
        ctx.strokeStyle = isAgentSpeaking 
          ? `rgba(255, 179, 0, ${0.7 - w * 0.2})` 
          : `rgba(159, 164, 183, ${0.2 - w * 0.05})`;
          
        ctx.beginPath();
        
        for (let x = 0; x < width; x++) {
          const y = (height / 2) + Math.sin(x * freq + offset + (w * Math.PI / 4)) * amp;
          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        
        ctx.stroke();
      }
    }
  }
  
  draw();
}

function connectMicrophoneAnalyser() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
  
  navigator.mediaDevices.getUserMedia({ audio: true })
    .then(stream => {
      microphoneStream = stream;
      
      // Setup Web Audio API
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const source = audioContext.createMediaStreamSource(stream);
      audioAnalyser = audioContext.createAnalyser();
      audioAnalyser.fftSize = 256;
      
      source.connect(audioAnalyser);
    })
    .catch(err => {
      console.warn("Microphone access failed for visualizer:", err);
      // Fallback to simulated visualizer is handled automatically by animation loop
    });
}

function disconnectMicrophoneStream() {
  if (microphoneStream) {
    microphoneStream.getTracks().forEach(track => track.stop());
    microphoneStream = null;
  }
  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }
  audioAnalyser = null;
}

// Resize Canvas dynamically
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
}

// 8. Download / Action Utilities
function downloadReportFile() {
  const markdown = generateReportMarkdown();
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  
  const companyName = (answers[2] || "Empresa").replace(/[^a-z0-9]/gi, '_').toLowerCase();
  
  const a = document.createElement('a');
  a.href = url;
  a.download = `fase0_radiografia_${companyName}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function copyReportToClipboard() {
  const markdown = generateReportMarkdown();
  navigator.clipboard.writeText(markdown).then(() => {
    copyBtnText.textContent = "¡Copiado!";
    setTimeout(() => {
      copyBtnText.textContent = "Copiar";
    }, 2000);
  }).catch(err => {
    console.error("Clipboard copy failed:", err);
  });
}

function restartFlow() {
  // Clear answers
  for (let key in answers) delete answers[key];
  
  // Reset navigation states
  reportSection.classList.add('hidden');
  flowSection.classList.remove('hidden');
  
  // Go to step 1
  loadQuestion(0);
}

// 9. Event Listeners & Bootstrapping
function setupEventListeners() {
  // Nav buttons
  prevBtn.addEventListener('click', handlePrev);
  nextBtn.addEventListener('click', handleNext);
  
  // Mic Recording trigger
  recordBtn.addEventListener('click', () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  });

  // Keyboard panel toggle
  keyboardToggleBtn.addEventListener('click', () => toggleKeyboardInput());
  
  // Typing listener to enable/disable Next button in real-time
  keyboardTextarea.addEventListener('input', () => {
    const val = keyboardTextarea.value.trim();
    transcriptionText.textContent = val;
    
    if (val.length > 1) {
      nextBtn.removeAttribute('disabled');
      saveAnswer(currentStepIndex, val);
      transcriptionPlaceholder.classList.add('hidden');
    } else {
      nextBtn.setAttribute('disabled', 'true');
      transcriptionPlaceholder.classList.remove('hidden');
    }
  });

  // Sync textbox focus states for border highlighting
  keyboardTextarea.addEventListener('focus', () => {
    transcriptionContainer.classList.add('focused');
  });
  keyboardTextarea.addEventListener('blur', () => {
    transcriptionContainer.classList.remove('focused');
  });

  // Report actions
  copyReportBtn.addEventListener('click', copyReportToClipboard);
  downloadReportBtn.addEventListener('click', downloadReportFile);
  restartBtn.addEventListener('click', restartFlow);

  // Resize canvas when viewport changes
  window.addEventListener('resize', () => {
    resizeCanvas();
  });
}

function bootstrap() {
  // Initial size setup for canvas
  resizeCanvas();
  
  // Start animations loop
  startVisualizerAnimation();
  
  // Set up events
  setupEventListeners();
  
  // Try initializing Speech Recognition
  const speechSupport = initSpeechRecognition();
  if (!speechSupport) {
    statusText.textContent = "Modo Texto Activado";
    statusDot.style.boxShadow = "none";
    statusDot.className = "status-indicator-dot";
    // Force expand keyboard in fallback mode
    toggleKeyboardInput(true);
  }

  // Load first question (loads agent speech immediately)
  loadQuestion(0);
}

// Run bootstrapping once DOM is ready
window.addEventListener('DOMContentLoaded', bootstrap);
// Fetch voices once loaded to ensure availability
if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {};
}
