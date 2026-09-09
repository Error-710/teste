// =========================================================
// VÉU — leitura de cartas com IA
// Protótipo em HTML/CSS/JS puro. Sem build, sem backend.
// =========================================================

// ================= CONFIGURAÇÃO DA API =================
// Substitua pela sua chave real antes de usar.
// Este é um protótipo: a chave fica exposta no frontend de propósito.
// Antes de colocar em produção, mova estas chamadas para um backend
// que guarde a chave em uma variável de ambiente.
const API_KEYS = [
  "AQ.Ab8RN6ITwE7vcvrqVUw2tFzdChNYdtsioCoe4T3zW6FcmhriBQ",
  "AQ.Ab8RN6Kgj_Sy4lSu79LwGIq-qK-lAqlXcypPE6gUGN6HnIxoKA",
  "AQ.Ab8RN6JEpK_gx-OiUj4h0Q9UAHBhSF1a6IF6maMd4DgMaqSSlA",
  "AQ.Ab8RN6J1pHF7Pa-nq9afvHH3SXm0qa3ZnbgCktGhcCN2Br0JyQ",
];
const API_MODEL = "gemini-3.6-flash";
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${API_MODEL}:generateContent`;

async function callAI(messages, { maxTokens = 1200 } = {}) {
  const activeKeys = API_KEYS.filter((key) => !key.startsWith("COLOQUE_"));
  if (activeKeys.length === 0) {
    throw new Error("Chave da API Gemini não configurada.");
  }

  const contents = messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: (Array.isArray(message.content) ? message.content : [{ type: "text", text: message.content }]).map(
      (part) => {
        if (part.type === "image_url") {
          const match = part.image_url.url.match(/^data:(.*);base64,(.*)$/s);
          if (!match) throw new Error("Formato de imagem inválido para o Gemini.");
          return { inlineData: { mimeType: match[1], data: match[2] } };
        }
        return { text: part.text };
      },
    ),
  }));

  const request = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents,
      generationConfig: {
        maxOutputTokens: maxTokens,
        responseMimeType: "application/json",
      },
    }),
  };

  let lastError = null;

  for (const [keyIndex, apiKey] of activeKeys.entries()) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let response;
      try {
        response = await fetch(`${API_URL}?key=${encodeURIComponent(apiKey)}`, request);
      } catch (error) {
        lastError = new Error(`Falha de rede usando a chave ${keyIndex + 1}: ${error.message}`);
        break;
      }

      if (response.ok) {
        const data = await response.json();
        const candidate = data.candidates?.[0];
        if (candidate?.finishReason === "MAX_TOKENS") {
          throw new Error("O Gemini interrompeu a resposta por atingir o limite de tokens.");
        }
        const text = candidate?.content?.parts
          ?.map((part) => part.text || "")
          .join("")
          .trim();

        if (!text) {
          throw new Error("Resposta do Gemini sem conteúdo de texto.");
        }
        return text;
      }

      let detail = "";
      try {
        const errorData = await response.json();
        detail = errorData.error?.message || "";
      } catch {
        // Mantém o status HTTP quando a API não retorna JSON.
      }

      lastError = new Error(
        `Falha na API Gemini (${response.status})${detail ? `: ${detail}` : ""}`,
      );

      if (response.status === 503 && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, (attempt + 1) * 1000));
        continue;
      }

      // Cota, chave inválida, permissão e erros do servidor usam a próxima chave.
      break;
    }
  }

  throw lastError || new Error("Nenhuma chave Gemini conseguiu concluir a solicitação.");
}

function extractJSON(rawText) {
  const cleaned = rawText
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) {
    const preview = cleaned.replace(/\s+/g, " ").slice(0, 180);
    throw new Error(`A IA não retornou um JSON reconhecível. Resposta recebida: ${preview}`);
  }
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new Error("A IA retornou um JSON inválido. Tente fazer a leitura novamente.");
  }
}

// ================= MAPEAMENTO DO BARALHO =================

// As 36 cartas do Baralho Cigano, com uma leitura breve de referência
// (usada como apoio visual nos cards de resultado).
const BARALHO_CIGANO = [
  { numero: 1, nome: "O Cavaleiro", significado: "novidades, mensagens, movimento" },
  { numero: 2, nome: "O Trevo", significado: "pequena sorte, oportunidade passageira" },
  { numero: 3, nome: "O Navio", significado: "viagem, distância, comércio" },
  { numero: 4, nome: "A Casa", significado: "lar, família, estabilidade" },
  { numero: 5, nome: "A Árvore", significado: "saúde, crescimento, raízes" },
  { numero: 6, nome: "As Nuvens", significado: "confusão, dúvida, instabilidade" },
  { numero: 7, nome: "A Cobra", significado: "traição, complicação, sedução" },
  { numero: 8, nome: "O Caixão", significado: "fim de ciclo, transformação" },
  { numero: 9, nome: "O Buquê", significado: "convite, gratidão, beleza" },
  { numero: 10, nome: "A Foice", significado: "corte súbito, decisão rápida" },
  { numero: 11, nome: "O Chicote", significado: "conflito, repetição, discussão" },
  { numero: 12, nome: "Os Pássaros", significado: "conversas, nervosismo, dualidade" },
  { numero: 13, nome: "A Criança", significado: "início, ingenuidade, algo novo" },
  { numero: 14, nome: "A Raposa", significado: "astúcia, desconfiança, trabalho" },
  { numero: 15, nome: "O Urso", significado: "proteção, poder, ciúme" },
  { numero: 16, nome: "A Estrela", significado: "esperança, orientação, clareza" },
  { numero: 17, nome: "A Cegonha", significado: "mudança, renovação, transição" },
  { numero: 18, nome: "O Cachorro", significado: "lealdade, amizade, confiança" },
  { numero: 19, nome: "A Torre", significado: "solidão, autoridade, instituição" },
  { numero: 20, nome: "O Jardim", significado: "vida social, público, encontros" },
  { numero: 21, nome: "A Montanha", significado: "obstáculo, atraso, resistência" },
  { numero: 22, nome: "Os Caminhos", significado: "escolha, decisão, alternativas" },
  { numero: 23, nome: "Os Ratos", significado: "perda, desgaste, preocupação" },
  { numero: 24, nome: "O Coração", significado: "amor, afeto, sentimento verdadeiro" },
  { numero: 25, nome: "O Anel", significado: "compromisso, união, contrato" },
  { numero: 26, nome: "O Livro", significado: "segredo, conhecimento, algo oculto" },
  { numero: 27, nome: "A Carta", significado: "mensagem, notícia, comunicação" },
  { numero: 28, nome: "O Homem", significado: "figura masculina, consulente ou terceiro" },
  { numero: 29, nome: "A Mulher", significado: "figura feminina, consulente ou terceiro" },
  { numero: 30, nome: "Os Lírios", significado: "harmonia, maturidade, paz" },
  { numero: 31, nome: "O Sol", significado: "sucesso, vitalidade, clareza" },
  { numero: 32, nome: "A Lua", significado: "emoção, intuição, reconhecimento" },
  { numero: 33, nome: "A Chave", significado: "solução, certeza, destino" },
  { numero: 34, nome: "Os Peixes", significado: "abundância, dinheiro, fluxo" },
  { numero: 35, nome: "A Âncora", significado: "estabilidade, trabalho, segurança" },
  { numero: 36, nome: "A Cruz", significado: "destino, provação, carga" },
];

// Mapeamento oficial: carta do baralho comum -> carta do Baralho Cigano.
// A IA nunca decide essa correspondência; o código sempre consulta este objeto.
const BARALHO_COMUM_PARA_CIGANO = {
  "9 de Copas": { numero: 1, nome: "O Cavaleiro" },
  "6 de Ouros": { numero: 2, nome: "O Trevo" },
  "10 de Espadas": { numero: 3, nome: "O Navio" },
  "Rei de Copas": { numero: 4, nome: "A Casa" },
  "7 de Copas": { numero: 5, nome: "A Árvore" },
  "Rei de Paus": { numero: 6, nome: "As Nuvens" },
  "Dama de Paus": { numero: 7, nome: "A Cobra" },
  "9 de Ouros": { numero: 8, nome: "O Caixão" },
  "Dama de Espadas": { numero: 9, nome: "O Buquê" },
  "Valete de Ouros": { numero: 10, nome: "A Foice" },
  "Valete de Paus": { numero: 11, nome: "O Chicote" },
  "7 de Ouros": { numero: 12, nome: "Os Pássaros" },
  "Valete de Espadas": { numero: 13, nome: "A Criança" },
  "9 de Paus": { numero: 14, nome: "A Raposa" },
  "10 de Paus": { numero: 15, nome: "O Urso" },
  "6 de Copas": { numero: 16, nome: "A Estrela" },
  "Dama de Copas": { numero: 17, nome: "A Cegonha" },
  "10 de Copas": { numero: 18, nome: "O Cachorro" },
  "6 de Espadas": { numero: 19, nome: "A Torre" },
  "8 de Espadas": { numero: 20, nome: "O Jardim" },
  "8 de Paus": { numero: 21, nome: "A Montanha" },
  "Dama de Ouros": { numero: 22, nome: "Os Caminhos" },
  "7 de Paus": { numero: 23, nome: "Os Ratos" },
  "Valete de Copas": { numero: 24, nome: "O Coração" },
  "Ás de Paus": { numero: 25, nome: "O Anel" },
  "10 de Ouros": { numero: 26, nome: "O Livro" },
  "7 de Espadas": { numero: 27, nome: "A Carta" },
  "Ás de Copas": { numero: 28, nome: "O Homem" },
  "Ás de Espadas": { numero: 29, nome: "A Mulher" },
  "Rei de Espadas": { numero: 30, nome: "Os Lírios" },
  "Ás de Ouros": { numero: 31, nome: "O Sol" },
  "8 de Copas": { numero: 32, nome: "A Lua" },
  "8 de Ouros": { numero: 33, nome: "A Chave" },
  "Rei de Ouros": { numero: 34, nome: "Os Peixes" },
  "9 de Espadas": { numero: 35, nome: "A Âncora" },
  "6 de Paus": { numero: 36, nome: "A Cruz" },
};

function buscarSignificadoCigano(nomeCarta) {
  return BARALHO_CIGANO.find((c) => c.nome === nomeCarta);
}

// Cartas do baralho comum que não possuem correspondência no sistema de
// 36 cartas do Baralho Cigano. A validação nunca depende apenas da IA:
// este é o critério final de verdade, consultado sempre pelo nome
// completo da carta (valor + naipe).
const CARTAS_NAO_PERMITIDAS = [
  { valor: "2", naipe: "Copas" },
  { valor: "3", naipe: "Copas" },
  { valor: "4", naipe: "Copas" },
  { valor: "5", naipe: "Copas" },

  { valor: "2", naipe: "Ouros" },
  { valor: "3", naipe: "Ouros" },
  { valor: "4", naipe: "Ouros" },
  { valor: "5", naipe: "Ouros" },

  { valor: "2", naipe: "Espadas" },
  { valor: "3", naipe: "Espadas" },
  { valor: "4", naipe: "Espadas" },
  { valor: "5", naipe: "Espadas" },

  { valor: "2", naipe: "Paus" },
  { valor: "3", naipe: "Paus" },
  { valor: "4", naipe: "Paus" },
  { valor: "5", naipe: "Paus" },
];

const CARTAS_NAO_PERMITIDAS_NOMES = CARTAS_NAO_PERMITIDAS.map((c) => `${c.valor} de ${c.naipe}`);

function simboloNaipe(naipe) {
  if (naipe === "Copas") return "♥";
  if (naipe === "Ouros") return "♦";
  if (naipe === "Espadas") return "♠";
  return "♣"; // Paus
}

function corNaipe(naipe) {
  return naipe === "Copas" || naipe === "Ouros" ? "red" : "black";
}

function parseNomeCartaComum(nome) {
  // formato sempre "<valor> de <naipe>" — o valor nunca contém espaço
  const partes = nome.split(" ");
  return { valor: partes[0], naipe: partes[partes.length - 1] };
}

function criarCardVisualHTML({ valor, naipe }, ribbonText) {
  const simbolo = simboloNaipe(naipe);
  const cor = corNaipe(naipe);
  const ribbon = ribbonText
    ? `<span class="playing-card__ribbon">${ribbonText}</span>`
    : "";
  return `
    <div class="playing-card playing-card--${cor}">
      <span class="playing-card__corner playing-card__corner--top">${valor}<br>${simbolo}</span>
      <span class="playing-card__center">${simbolo}</span>
      <span class="playing-card__corner playing-card__corner--bottom">${valor}<br>${simbolo}</span>
      ${ribbon}
    </div>
  `;
}

function renderizarCartasProibidas() {
  const container = document.getElementById("forbidden-grid-container");
  if (!container) return;

  const naipes = ["Copas", "Ouros", "Espadas", "Paus"];
  container.innerHTML = naipes
    .map((naipe) => {
      const cartasDoNaipe = CARTAS_NAO_PERMITIDAS.filter((c) => c.naipe === naipe);
      const cardsHtml = cartasDoNaipe
        .map((c) => criarCardVisualHTML(c, "Não usar"))
        .join("");
      return `
        <div class="forbidden-suit">
          <h3 class="forbidden-suit__title">${naipe}</h3>
          <div class="forbidden-grid">${cardsHtml}</div>
        </div>
      `;
    })
    .join("");
}

// Verifica cada carta identificada, no modo Baralho comum, contra as
// 36 correspondências conhecidas e contra a lista de cartas proibidas.
// Retorna o primeiro problema encontrado, ou null se tudo estiver certo.
function validarCartasBaralhoComum(cartas) {
  for (const c of cartas) {
    if (!c.carta) continue; // carta não identificada é tratada à parte, não interrompe a leitura

    if (CARTAS_NAO_PERMITIDAS_NOMES.includes(c.carta)) {
      return { tipo: "proibida", carta: c.carta, posicao: c.posicao };
    }
    if (!BARALHO_COMUM_PARA_CIGANO[c.carta]) {
      return { tipo: "sem_correspondencia", carta: c.carta, posicao: c.posicao };
    }
  }
  return null;
}

// ================= ELEMENTOS DO DOM =================

const form = document.getElementById("reading-form");
const formSection = document.getElementById("form-section");
const loadingSection = document.getElementById("loading-section");
const resultSection = document.getElementById("result-section");
const errorSection = document.getElementById("error-section");

const nomeInput = document.getElementById("nome");
const nascimentoInput = document.getElementById("nascimento");
const perguntaInput = document.getElementById("pergunta");
const contextoInput = document.getElementById("contexto");

const uploadZone = document.getElementById("upload-zone");
const uploadInput = document.getElementById("upload-input");
const uploadEmpty = document.getElementById("upload-empty");
const uploadPreview = document.getElementById("upload-preview");
const previewImage = document.getElementById("preview-image");
const btnChooseFile = document.getElementById("btn-choose-file");
const btnReplaceFile = document.getElementById("btn-replace-file");
const btnRemoveFile = document.getElementById("btn-remove-file");

const forbiddenWarning = document.getElementById("forbidden-warning");

const btnOpenCamera = document.getElementById("btn-open-camera");
const uploadCamera = document.getElementById("upload-camera");
const cameraVideo = document.getElementById("camera-video");
const cameraCanvas = document.getElementById("camera-canvas");
const cameraLive = document.getElementById("camera-live");
const cameraCaptured = document.getElementById("camera-captured");
const cameraCapturedImage = document.getElementById("camera-captured-image");
const btnCapturePhoto = document.getElementById("btn-capture-photo");
const btnRetakePhoto = document.getElementById("btn-retake-photo");
const btnConfirmPhoto = document.getElementById("btn-confirm-photo");
const btnCancelCamera = document.getElementById("btn-cancel-camera");
const cameraError = document.getElementById("camera-error");

const errorCardVisual = document.getElementById("error-card-visual");

const btnSubmit = document.getElementById("btn-submit");
const formGeneralError = document.getElementById("form-general-error");

const loadingText = document.getElementById("loading-text");

const btnNewReading = document.getElementById("btn-new-reading");
const btnErrorRetry = document.getElementById("btn-error-retry");
const errorMessage = document.getElementById("error-message");

// estado da imagem selecionada (base64 + metadados)
let imagemSelecionada = null; // { base64, mediaType }

// estado da câmera
let cameraStream = null;
let fotoCapturadaTemp = null; // { base64, mediaType, dataUrl } antes de confirmar

// ================= AVISO: CARTAS SEM CORRESPONDÊNCIA =================

renderizarCartasProibidas();

form.querySelectorAll('input[name="baralho"]').forEach((radio) => {
  radio.addEventListener("change", atualizarVisibilidadeAvisoBaralhoComum);
});

function atualizarVisibilidadeAvisoBaralhoComum() {
  const selecionado = form.querySelector('input[name="baralho"]:checked');
  const mostrar = Boolean(selecionado && selecionado.value === "comum");
  forbiddenWarning.hidden = !mostrar;
}

// ================= UPLOAD E PREVIEW =================

btnChooseFile.addEventListener("click", () => uploadInput.click());
btnReplaceFile.addEventListener("click", () => uploadInput.click());

btnRemoveFile.addEventListener("click", () => {
  imagemSelecionada = null;
  uploadInput.value = "";
  uploadPreview.hidden = true;
  uploadEmpty.hidden = false;
  previewImage.src = "";
});

uploadInput.addEventListener("change", (event) => {
  const file = event.target.files && event.target.files[0];
  if (file) processarArquivoSelecionado(file);
});

["dragenter", "dragover"].forEach((eventName) => {
  uploadZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    uploadZone.classList.add("is-dragover");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  uploadZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    uploadZone.classList.remove("is-dragover");
  });
});

uploadZone.addEventListener("drop", (event) => {
  const file = event.dataTransfer.files && event.dataTransfer.files[0];
  if (file) processarArquivoSelecionado(file);
});

// ================= CÂMERA (captura dentro do site) =================

btnOpenCamera.addEventListener("click", abrirCamera);
btnCapturePhoto.addEventListener("click", capturarFoto);
btnRetakePhoto.addEventListener("click", tirarNovamente);
btnConfirmPhoto.addEventListener("click", confirmarFotoCamera);
btnCancelCamera.addEventListener("click", fecharCamera);

async function abrirCamera() {
  cameraError.textContent = "";

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    cameraError.textContent =
      "Este navegador não permite acessar a câmera. Você ainda pode selecionar uma foto do dispositivo.";
    return;
  }

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });

    cameraVideo.srcObject = cameraStream;
    uploadEmpty.hidden = true;
    uploadPreview.hidden = true;
    uploadCamera.hidden = false;
    cameraLive.hidden = false;
    cameraCaptured.hidden = true;
  } catch (err) {
    console.error(err);
    cameraError.textContent =
      "Não foi possível acessar a câmera (permissão negada ou nenhuma câmera disponível). Você ainda pode selecionar uma foto do dispositivo.";
  }
}

function pararStreamCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
}

function capturarFoto() {
  const track = cameraStream && cameraStream.getVideoTracks()[0];
  const settings = track ? track.getSettings() : {};
  const largura = settings.width || cameraVideo.videoWidth || 640;
  const altura = settings.height || cameraVideo.videoHeight || 480;

  cameraCanvas.width = largura;
  cameraCanvas.height = altura;
  const ctx = cameraCanvas.getContext("2d");
  ctx.drawImage(cameraVideo, 0, 0, largura, altura);

  const dataUrl = cameraCanvas.toDataURL("image/jpeg", 0.92);
  const [meta, base64] = dataUrl.split(",");
  const mediaType = meta.match(/data:(.*);base64/)[1];
  fotoCapturadaTemp = { base64, mediaType, dataUrl };

  cameraCapturedImage.src = dataUrl;
  cameraLive.hidden = true;
  cameraCaptured.hidden = false;
}

function tirarNovamente() {
  fotoCapturadaTemp = null;
  cameraCaptured.hidden = true;
  cameraLive.hidden = false;
}

function confirmarFotoCamera() {
  if (!fotoCapturadaTemp) return;

  imagemSelecionada = { base64: fotoCapturadaTemp.base64, mediaType: fotoCapturadaTemp.mediaType };
  previewImage.src = fotoCapturadaTemp.dataUrl;
  limparErroCampo("foto");

  fecharCamera();
  uploadPreview.hidden = false;
  uploadEmpty.hidden = true;
}

function fecharCamera() {
  pararStreamCamera();
  fotoCapturadaTemp = null;
  uploadCamera.hidden = true;
  cameraLive.hidden = false;
  cameraCaptured.hidden = true;
  cameraError.textContent = "";

  if (imagemSelecionada) {
    uploadPreview.hidden = false;
    uploadEmpty.hidden = true;
  } else {
    uploadEmpty.hidden = false;
    uploadPreview.hidden = true;
  }
}

function processarArquivoSelecionado(file) {
  if (!file.type.startsWith("image/")) {
    mostrarErroCampo("foto", "Este arquivo não é uma imagem. Envie uma foto em formato JPG, PNG ou similar.");
    return;
  }

  limparErroCampo("foto");

  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = reader.result; // "data:image/png;base64,...."
    const [meta, base64] = dataUrl.split(",");
    const mediaType = meta.match(/data:(.*);base64/)[1];

    imagemSelecionada = { base64, mediaType };
    previewImage.src = dataUrl;
    uploadEmpty.hidden = true;
    uploadPreview.hidden = false;
  };
  reader.onerror = () => {
    mostrarErroCampo("foto", "Não foi possível ler esta imagem. Tente outro arquivo.");
  };
  reader.readAsDataURL(file);
}

// ================= VALIDAÇÃO =================

function mostrarErroCampo(campo, mensagem) {
  const el = document.querySelector(`[data-error-for="${campo}"]`);
  if (el) el.textContent = mensagem;
}

function limparErroCampo(campo) {
  const el = document.querySelector(`[data-error-for="${campo}"]`);
  if (el) el.textContent = "";
}

function limparTodosOsErros() {
  document.querySelectorAll(".field__error").forEach((el) => (el.textContent = ""));
  formGeneralError.textContent = "";
}

function validarFormulario() {
  limparTodosOsErros();
  let valido = true;

  if (!nomeInput.value.trim()) {
    mostrarErroCampo("nome", "Informe o nome completo.");
    valido = false;
  }

  if (!nascimentoInput.value) {
    mostrarErroCampo("nascimento", "Informe a data de nascimento.");
    valido = false;
  }

  const baralhoSelecionado = form.querySelector('input[name="baralho"]:checked');
  if (!baralhoSelecionado) {
    mostrarErroCampo("baralho", "Escolha um tipo de baralho.");
    valido = false;
  }

  if (!perguntaInput.value.trim()) {
    mostrarErroCampo("pergunta", "Escreva o que você quer saber.");
    valido = false;
  }

  if (!imagemSelecionada) {
    mostrarErroCampo("foto", "Envie uma foto das cartas tiradas.");
    valido = false;
  }

  return valido;
}

// ================= IDENTIFICAÇÃO DAS CARTAS =================

function promptIdentificacao(tipoBaralho) {
  if (tipoBaralho === "cigano") {
    return `Você está olhando para uma foto de uma tiragem do Baralho Cigano (36 cartas).
Identifique cada carta visível, na ordem em que aparecem na imagem (posição 1, 2, 3...).
Responda SOMENTE com um JSON neste formato, sem nenhum texto antes ou depois:
{"cartas":[{"posicao":1,"carta":"O Cavaleiro"}]}
Use exatamente os nomes das 36 cartas do Baralho Cigano (ex.: "O Cavaleiro", "A Torre", "Os Peixes").
Se não conseguir identificar uma carta com segurança, retorne para ela {"posicao":N,"carta":null,"confianca":"baixa"} em vez de adivinhar.`;
  }

  if (tipoBaralho === "tarot") {
    return `Você está olhando para uma foto de uma tiragem de Tarot.
Identifique cada carta visível, na ordem em que aparecem na imagem (posição 1, 2, 3...), incluindo se está na posição normal ou invertida quando for possível perceber.
Responda SOMENTE com um JSON neste formato, sem nenhum texto antes ou depois:
{"cartas":[{"posicao":1,"carta":"O Louco","invertida":false}]}
Se não conseguir identificar uma carta com segurança, retorne para ela {"posicao":N,"carta":null,"confianca":"baixa"} em vez de adivinhar. Nunca invente uma carta.`;
  }

  // baralho comum
  return `Você está olhando para uma foto de uma tiragem de baralho comum (52 cartas).
Identifique cada carta visível, na ordem em que aparecem na imagem (posição 1, 2, 3...).
Responda SOMENTE com um JSON neste formato, sem nenhum texto antes ou depois:
{"cartas":[{"posicao":1,"carta":"9 de Copas"}]}
Use o formato "<valor> de <naipe>", com valores Ás, 6, 7, 8, 9, 10, Valete, Dama ou Rei, e naipes Copas, Ouros, Paus ou Espadas.
Se não conseguir identificar uma carta com segurança, retorne para ela {"posicao":N,"carta":null,"confianca":"baixa"} em vez de adivinhar.`;
}

async function identificarCartas(tipoBaralho, imagem) {
  if (!imagem || !imagem.base64 || !imagem.mediaType) {
    throw new Error("A imagem selecionada está vazia ou em formato inválido.");
  }

  if (!/^image\/(jpeg|jpg|png|webp|gif)$/i.test(imagem.mediaType)) {
    throw new Error("Formato de imagem não suportado. Use JPG, PNG, WEBP ou GIF.");
  }

const messages = [
  {
    role: "user",
    content: [
      {
        type: "image_url",
        image_url: {
          url: `data:${imagem.mediaType};base64,${imagem.base64}`,
        },
      },
      {
        type: "text",
        text: promptIdentificacao(tipoBaralho),
      },
    ],
  },
];

  const textoResposta = await callAI(messages, { maxTokens: 800 });
  const json = extractJSON(textoResposta);

  if (!json || !Array.isArray(json.cartas)) {
    throw new Error("Formato de resposta inesperado ao identificar as cartas.");
  }

  return json.cartas;
}

// ================= CONVERSÃO DO BARALHO COMUM =================

function converterParaCigano(cartasComuns) {
  return cartasComuns.map((item) => {
    if (!item.carta) {
      return { ...item, conversao: null };
    }
    const correspondente = BARALHO_COMUM_PARA_CIGANO[item.carta];
    return { ...item, conversao: correspondente || null };
  });
}

// ================= INTERPRETAÇÃO =================

function montarListaCartasParaPrompt(tipoBaralho, cartas) {
  return cartas
    .map((c) => {
      if (!c.carta) {
        return `Posição ${c.posicao}: carta não identificada com segurança.`;
      }
      if (tipoBaralho === "comum") {
        const nomeCigano = c.conversao ? c.conversao.nome : "sem correspondência conhecida";
        return `Posição ${c.posicao}: ${c.carta} → Baralho Cigano: ${nomeCigano}.`;
      }
      return `Posição ${c.posicao}: ${c.carta}${c.invertida ? " (invertida)" : ""}.`;
    })
    .join("\n");
}

async function gerarInterpretacao(dados, cartasProcessadas) {
  const listaCartas = montarListaCartasParaPrompt(dados.tipoBaralho, cartasProcessadas);

  const prompt = `Você é um leitor experiente de ${nomeDoBaralho(dados.tipoBaralho)}, com um tom acolhedor, direto e sem clichês de místico genérico.

Dados do consulente:
- Nome: ${dados.nome}
- Data de nascimento: ${dados.nascimento} (informação complementar apenas; não faça astrologia ou numerologia com ela)
- Pergunta: ${dados.pergunta}
- Contexto informado: ${dados.contexto || "não informado"}

Cartas da tiragem, em ordem:
${listaCartas}

Monte a interpretação relacionando as cartas diretamente com a pergunta e o contexto acima — se a pergunta for sobre relacionamento, interprete no campo afetivo; se for sobre trabalho, no campo profissional; se for sobre uma decisão, avalie os caminhos possíveis. Não liste "carta X significa Y" isoladamente: teça uma leitura conectada. Se alguma carta não foi identificada, mencione isso com naturalidade, sem inventar o que ela seria.

Responda SOMENTE com um JSON neste formato, sem texto antes ou depois:
{
  "interpretacao": "texto corrido da interpretação completa, conectando as cartas à pergunta",
  "sintese": "uma conclusão curta e direta respondendo à pergunta",
  "conselho": "uma consideração final baseada na simbologia das cartas"
}`;

  const messages = [{ role: "user", content: prompt }];
  const textoResposta = await callAI(messages, { maxTokens: 2200 });
  const json = extractJSON(textoResposta);

  if (!json || !json.interpretacao || !json.sintese || !json.conselho) {
    throw new Error("Formato de resposta inesperado ao gerar a interpretação.");
  }

  return json;
}

function nomeDoBaralho(tipo) {
  if (tipo === "cigano") return "Baralho Cigano";
  if (tipo === "tarot") return "Tarot";
  return "Baralho Cigano (a partir do baralho comum)";
}

// ================= RENDERIZAÇÃO DO RESULTADO =================

function renderizarResultado(dados, cartasProcessadas, interpretacao) {
  document.getElementById("res-nome").textContent = dados.nome;
  document.getElementById("res-nascimento").textContent = formatarData(dados.nascimento);
  document.getElementById("res-baralho").textContent = nomeDoBaralho(dados.tipoBaralho);
  document.getElementById("res-pergunta").textContent = dados.pergunta;

  const grid = document.getElementById("cards-grid");
  grid.innerHTML = "";

  cartasProcessadas.forEach((c) => {
    const card = document.createElement("article");
    card.className = "card-item" + (!c.carta ? " card-item--unknown" : "");

    const posicao = document.createElement("p");
    posicao.className = "card-item__position";
    posicao.textContent = `Posição ${c.posicao}`;
    card.appendChild(posicao);

    if (!c.carta) {
      const nome = document.createElement("p");
      nome.className = "card-item__name";
      nome.textContent = "Carta não identificada";
      card.appendChild(nome);

      const meaning = document.createElement("p");
      meaning.className = "card-item__meaning";
      meaning.textContent = "A imagem não permitiu identificar esta carta com segurança.";
      card.appendChild(meaning);
    } else if (dados.tipoBaralho === "comum") {
      const conversao = document.createElement("p");
      conversao.className = "card-item__conversion";
      conversao.textContent = c.carta + " →";
      card.appendChild(conversao);

      const nomeFinal = c.conversao ? c.conversao.nome : "sem correspondência conhecida";
      const nome = document.createElement("p");
      nome.className = "card-item__name";
      nome.textContent = `Carta ${c.conversao ? c.conversao.numero : "?"} — ${nomeFinal}`;
      card.appendChild(nome);

      const significado = c.conversao ? buscarSignificadoCigano(c.conversao.nome) : null;
      if (significado) {
        const meaning = document.createElement("p");
        meaning.className = "card-item__meaning";
        meaning.textContent = significado.significado;
        card.appendChild(meaning);
      }
    } else {
      const nome = document.createElement("p");
      nome.className = "card-item__name";
      nome.textContent = c.carta + (c.invertida ? " (invertida)" : "");
      card.appendChild(nome);

      if (dados.tipoBaralho === "cigano") {
        const significado = buscarSignificadoCigano(c.carta);
        if (significado) {
          const meaning = document.createElement("p");
          meaning.className = "card-item__meaning";
          meaning.textContent = significado.significado;
          card.appendChild(meaning);
        }
      }
    }

    grid.appendChild(card);
  });

  document.getElementById("res-interpretacao").textContent = interpretacao.interpretacao;
  document.getElementById("res-sintese").textContent = interpretacao.sintese;
  document.getElementById("res-conselho").textContent = interpretacao.conselho;
}

function formatarData(valorISO) {
  if (!valorISO) return "";
  const [ano, mes, dia] = valorISO.split("-");
  return `${dia}/${mes}/${ano}`;
}

// ================= ESTADOS DE LOADING E ERRO =================

const MENSAGENS_LOADING = [
  "Analisando suas cartas...",
  "Identificando a tiragem...",
  "Interpretando as cartas...",
  "Preparando sua leitura...",
];

let loadingIntervalId = null;

function iniciarLoading() {
  formSection.hidden = true;
  errorSection.hidden = true;
  resultSection.hidden = true;
  loadingSection.hidden = false;

  let index = 0;
  loadingText.textContent = MENSAGENS_LOADING[0];
  loadingIntervalId = setInterval(() => {
    index = (index + 1) % MENSAGENS_LOADING.length;
    loadingText.textContent = MENSAGENS_LOADING[index];
  }, 2600);
}

function pararLoading() {
  if (loadingIntervalId) {
    clearInterval(loadingIntervalId);
    loadingIntervalId = null;
  }
  loadingSection.hidden = true;
}

function mostrarErroGeral(mensagem) {
  pararLoading();
  formSection.hidden = true;
  resultSection.hidden = true;
  errorSection.hidden = false;
  errorMessage.textContent = mensagem;
  errorCardVisual.hidden = true;
  errorCardVisual.innerHTML = "";
}

// Interrompe a leitura quando uma carta identificada não pode ser
// utilizada (proibida) ou não possui correspondência conhecida.
function mostrarErroCartaInvalida(problema) {
  pararLoading();
  formSection.hidden = true;
  resultSection.hidden = true;
  errorSection.hidden = false;

  if (problema.tipo === "proibida") {
    errorMessage.textContent = `Uma carta não permitida foi identificada na sua tiragem (posição ${problema.posicao}). "${problema.carta}" não possui correspondência no sistema de Baralho Cigano utilizado nesta leitura. Retire essa carta da tiragem e faça uma nova foto.`;
  } else {
    errorMessage.textContent = `A carta identificada na posição ${problema.posicao}, "${problema.carta}", não possui correspondência conhecida no sistema de Baralho Cigano utilizado nesta leitura. Verifique a tiragem e faça uma nova foto.`;
  }

  const { valor, naipe } = parseNomeCartaComum(problema.carta);
  const ribbon = problema.tipo === "proibida" ? "Não permitida" : "Sem correspondência";
  errorCardVisual.innerHTML = criarCardVisualHTML({ valor, naipe }, ribbon);
  errorCardVisual.hidden = false;
}

function mensagemAmigavelParaErro(error) {
  const texto = (error && error.message) || "";

  if (texto.includes("429")) {
    const espera = texto.match(/retry in ([\d.]+)s/i);
    const avisoEspera = espera ? ` Aguarde aproximadamente ${Math.ceil(Number(espera[1]))} segundos.` : "";
    return `A cota gratuita da API Gemini foi excedida para este modelo. Verifique o limite ou o faturamento no Google AI Studio e tente novamente depois.${avisoEspera}`;
  }
  if (texto.includes("503")) {
    return "O Gemini está temporariamente sobrecarregado. Aguarde alguns instantes e tente fazer a leitura novamente.";
  }
  if (texto.includes("Chave da API Gemini")) {
    return "Configure sua chave da API Gemini antes de fazer a leitura.";
  }
  if (texto.includes("Failed to fetch") || texto.includes("NetworkError")) {
    return "Não foi possível se conectar ao serviço de interpretação. Verifique sua conexão e tente novamente.";
  }
  if (texto.includes("Falha na API Gemini")) {
    return "O serviço de interpretação não respondeu corretamente. Tente novamente em instantes.";
  }
  if (texto.includes("JSON") || texto.includes("formato de resposta")) {
    return "A IA retornou uma resposta em formato inesperado. Tente novamente — às vezes uma segunda tentativa resolve.";
  }
  return "Algo deu errado ao interpretar sua leitura. Tente novamente.";
}

// ================= FLUXO PRINCIPAL =================

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!validarFormulario()) return;

  const dados = {
    nome: nomeInput.value.trim(),
    nascimento: nascimentoInput.value,
    tipoBaralho: form.querySelector('input[name="baralho"]:checked').value,
    pergunta: perguntaInput.value.trim(),
    contexto: contextoInput.value.trim(),
  };

  btnSubmit.disabled = true;
  iniciarLoading();

  try {
    const cartasIdentificadas = await identificarCartas(dados.tipoBaralho, imagemSelecionada);

    if (dados.tipoBaralho === "comum") {
      const problema = validarCartasBaralhoComum(cartasIdentificadas);
      if (problema) {
        mostrarErroCartaInvalida(problema);
        btnSubmit.disabled = false;
        return;
      }
    }

    const cartasProcessadas =
      dados.tipoBaralho === "comum" ? converterParaCigano(cartasIdentificadas) : cartasIdentificadas;

    loadingText.textContent = "Interpretando as cartas...";
    const interpretacao = await gerarInterpretacao(dados, cartasProcessadas);

    renderizarResultado(dados, cartasProcessadas, interpretacao);

    pararLoading();
    resultSection.hidden = false;
  } catch (error) {
    console.error(error);
    mostrarErroGeral(mensagemAmigavelParaErro(error));
  } finally {
    btnSubmit.disabled = false;
  }
});

btnNewReading.addEventListener("click", () => {
  resultSection.hidden = true;
  formSection.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
});

btnErrorRetry.addEventListener("click", () => {
  errorSection.hidden = true;
  formSection.hidden = false;
  btnSubmit.disabled = false;
});
