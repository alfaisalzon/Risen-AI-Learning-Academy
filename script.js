
const $ = id => document.getElementById(id);

const classSelect = $("classSelect");
const groupSelect = $("groupSelect");
const subjectSelect = $("subjectSelect");
const languageSelect = $("languageSelect");
const chatBox = $("chatBox");
const questionInput = $("questionInput");
const statusText = $("status");

let lastAnswer = "";

function updateSubjects() {
  const grade = classSelect.value;
  const group = groupSelect.value;
  const subjects = window.RISEN_BOOKS[grade][group] || [];

  subjectSelect.innerHTML = "";
  subjects.forEach(subject => {
    const option = document.createElement("option");
    option.value = subject;
    option.textContent = subject;
    subjectSelect.appendChild(option);
  });

  updateBookList();
}

function updateBookList() {
  const list = $("bookList");
  list.innerHTML = "";

  [...subjectSelect.options].forEach(option => {
    const item = document.createElement("div");
    item.className = "book-item";
    item.textContent = "📘 " + option.value;
    list.appendChild(item);
  });
}

function addMessage(text, type) {
  const message = document.createElement("div");
  message.className = "message " + type;
  message.textContent = text;
  chatBox.appendChild(message);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function getApiKey() {
  return localStorage.getItem("risen_gemini_key") || "";
}

function getModel() {
  return localStorage.getItem("risen_gemini_model") || "gemini-2.5-flash";
}

function makePrompt(question) {
  const grade = classSelect.value;
  const group = groupSelect.value;
  const subject = subjectSelect.value;
  const language = languageSelect.value;

  let languageInstruction = "Answer in both Urdu and English. Explain clearly in Urdu and provide important English terms.";
  if (language === "ur") languageInstruction = "Answer only in Urdu.";
  if (language === "en") languageInstruction = "Answer only in English.";

  return `
You are a helpful school teacher for The Risen High School.
Student class: ${grade}
Group: ${group}
Subject: ${subject}

Teach at the appropriate school level.
${languageInstruction}

Explain step by step, use headings where helpful, and give examples.
For numerical questions, show the working.
Do not invent textbook page numbers or claim that content is from an official Punjab Board book unless verified.
If you are unsure, say so honestly.

Student question:
${question}
`;
}

async function sendQuestion() {
  const question = questionInput.value.trim();
  if (!question) {
    statusText.textContent = "براہ کرم پہلے اپنا سوال لکھیں یا بولیں۔";
    return;
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    statusText.textContent = "Settings میں اپنی Gemini API Key درج کریں۔";
    $("settingsModal").classList.remove("hidden");
    return;
  }

  addMessage(question, "user");
  questionInput.value = "";
  statusText.textContent = "AI ٹیچر جواب تیار کر رہا ہے...";

  $("sendBtn").disabled = true;

  try {
    const model = getModel();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: makePrompt(question) }]
        }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 1800
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || "AI سروس سے جواب نہیں ملا۔");
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("\n")
      .trim();

    if (!answer) throw new Error("AI نے خالی جواب دیا۔");

    lastAnswer = answer;
    addMessage(answer, "ai");
    statusText.textContent = "جواب مکمل ہوگیا۔";

  } catch (error) {
    statusText.textContent = "خرابی: " + error.message;
  } finally {
    $("sendBtn").disabled = false;
  }
}

$("sendBtn").addEventListener("click", sendQuestion);

questionInput.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendQuestion();
  }
});

// Voice input
$("micBtn").addEventListener("click", () => {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    statusText.textContent = "آپ کے براؤزر میں Voice Input دستیاب نہیں۔ Chrome استعمال کریں۔";
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "ur-PK";
  recognition.interimResults = false;
  recognition.continuous = false;

  statusText.textContent = "اب اپنا سوال بولیں...";
  recognition.start();

  recognition.onresult = event => {
    const spokenText = event.results[0][0].transcript;
    questionInput.value = spokenText;
    statusText.textContent = "آپ کا سوال لکھ دیا گیا ہے۔ اب سوال بھیجیں۔";
  };

  recognition.onerror = event => {
    statusText.textContent = "Voice مسئلہ: " + event.error;
  };

  recognition.onend = () => {
    if (!questionInput.value.trim()) {
      statusText.textContent = "آواز موصول نہیں ہوئی۔ دوبارہ کوشش کریں۔";
    }
  };
});

// Voice output
$("speakBtn").addEventListener("click", () => {
  if (!lastAnswer) {
    statusText.textContent = "ابھی سنانے کے لیے کوئی جواب موجود نہیں۔";
    return;
  }

  if (!("speechSynthesis" in window)) {
    statusText.textContent = "آپ کے براؤزر میں Voice Output دستیاب نہیں۔";
    return;
  }

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(lastAnswer);
  utterance.lang = languageSelect.value === "en" ? "en-US" : "ur-PK";
  utterance.rate = 0.9;

  speechSynthesis.speak(utterance);
});

// Settings
$("settingsBtn").addEventListener("click", () => {
  $("apiKeyInput").value = getApiKey();
  $("modelInput").value = getModel();
  $("settingsModal").classList.remove("hidden");
});

$("closeSettings").addEventListener("click", () => {
  $("settingsModal").classList.add("hidden");
});

$("saveSettings").addEventListener("click", () => {
  const key = $("apiKeyInput").value.trim();
  const model = $("modelInput").value.trim();

  if (!key) {
    alert("API Key درج کریں۔");
    return;
  }

  localStorage.setItem("risen_gemini_key", key);
  localStorage.setItem("risen_gemini_model", model || "gemini-2.5-flash");

  $("settingsModal").classList.add("hidden");
  statusText.textContent = "Settings محفوظ ہوگئیں۔";
});

$("clearKey").addEventListener("click", () => {
  localStorage.removeItem("risen_gemini_key");
  localStorage.removeItem("risen_gemini_model");
  $("apiKeyInput").value = "";
  alert("اس براؤزر سے API Key ختم کردی گئی ہے۔");
});

classSelect.addEventListener("change", updateSubjects);
groupSelect.addEventListener("change", updateSubjects);
subjectSelect.addEventListener("change", updateBookList);

updateSubjects();

// PWA service worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(console.error);
  });
}
