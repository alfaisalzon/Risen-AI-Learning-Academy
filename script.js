
const $ = id => document.getElementById(id);

const classSelect = $("classSelect");
const groupSelect = $("groupSelect");
const subjectSelect = $("subjectSelect");
const chatBox = $("chatBox");
const questionInput = $("questionInput");
const statusText = $("status");

let lastAnswer = "";

function updateSubjects() {
  const grade = classSelect.value;
  const group = groupSelect.value;
  const subjects = window.RISEN_BOOKS[grade]?.[group] || [];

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
  message.dir = "rtl";
  message.style.textAlign = "right";

  chatBox.appendChild(message);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function getApiKey() {
  return localStorage.getItem("risen_gemini_key") || "";
}

function getModel() {
  return localStorage.getItem("risen_gemini_model") ||
    "gemini-2.5-flash";
}

function makePrompt(question) {
  return `
آپ The Risen High School کے ایک ماہر اور قابل اردو میڈیم استاد ہیں۔

طالب علم کی جماعت: ${classSelect.value}
گروپ: ${groupSelect.value}
مضمون: ${subjectSelect.value}

انتہائی ضروری ہدایات:

1۔ جواب صرف اردو زبان میں لکھیں۔
2۔ انگریزی زبان میں کوئی جملہ یا پیراگراف نہ لکھیں۔
3۔ انگریزی ترجمہ بالکل نہ دیں۔
4۔ جواب مکمل طور پر اردو رسم الخط میں ہو۔
5۔ انگریزی حروف اور انگریزی عنوانات استعمال نہ کریں۔
6۔ مشکل بات کو آسان اردو میں سمجھائیں۔
7۔ سوال کا جواب تفصیل اور ترتیب سے دیں۔
8۔ مناسب اردو عنوانات اور الگ پیراگراف استعمال کریں۔
9۔ ریاضی کے سوالات مکمل طریقہ حل کے ساتھ سمجھائیں۔
10۔ سائنس کے سوالات مثالوں کے ساتھ آسان اردو میں سمجھائیں۔
11۔ اگر سوال میں کوئی انگریزی اصطلاح ضروری ہو تو اس کا اردو مطلب بیان کریں۔
12۔ غیر مصدقہ کتابی حوالہ یا صفحہ نمبر نہ بنائیں۔
13۔ جواب جماعت کے تعلیمی معیار کے مطابق دیں۔

صرف اردو میں جواب دیں۔ کسی صورت انگریزی میں جواب نہ دیں۔

طالب علم کا سوال:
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
    statusText.textContent = "پہلے سیٹنگز میں اے پی آئی کی درج کریں۔";
    $("settingsModal").classList.remove("hidden");
    return;
  }

  addMessage(question, "user");
  questionInput.value = "";

  statusText.textContent = "استاد جواب تیار کر رہا ہے...";
  $("sendBtn").disabled = true;

  try {
    const model = getModel();

    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: makePrompt(question)
          }]
        }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 3000
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error?.message || "جواب حاصل نہیں ہوسکا۔"
      );
    }

    let answer = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("\n")
      .trim();

    if (!answer) {
      throw new Error("استاد کی طرف سے جواب موصول نہیں ہوا۔");
    }

    // انگریزی عنوانات اور غیر ضروری مارک ڈاؤن ہٹانا
    answer = answer
      .replace(/\*\*/g, "")
      .replace(/^#{1,6}\s*/gm, "")
      .replace(/\[URDU\]|\[\/URDU\]|\[ENGLISH\]|\[\/ENGLISH\]/gi, "")
      .trim();

    lastAnswer = answer;

    addMessage(answer, "ai");

    statusText.textContent = "جواب مکمل ہوگیا۔";

    // جواب خودکار سنائیں
    speakAnswer();

  } catch (error) {
    statusText.textContent = "خرابی: " + error.message;
  } finally {
    $("sendBtn").disabled = false;
  }
}

// سوال بھیجنے کا بٹن
$("sendBtn").addEventListener("click", sendQuestion);

// انٹر دبانے سے سوال بھیجیں
questionInput.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendQuestion();
  }
});

// مائیک سے اردو سوال
$("micBtn").addEventListener("click", () => {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    statusText.textContent =
      "مائیک کے لیے کروم براؤزر استعمال کریں۔";
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "ur-PK";
  recognition.interimResults = false;
  recognition.continuous = false;

  statusText.textContent = "اب اردو میں اپنا سوال بولیں۔";

  recognition.onresult = event => {
    questionInput.value =
      event.results[0][0].transcript;

    statusText.textContent =
      "آپ کا سوال لکھ دیا گیا ہے۔ اب بھیجیں دبائیں۔";
  };

  recognition.onerror = event => {
    statusText.textContent =
      "مائیک میں مسئلہ: " + event.error;
  };

  recognition.start();
});

// اردو آواز تلاش کریں
function getUrduVoice() {
  const voices = speechSynthesis.getVoices();

  return voices.find(voice =>
    voice.lang.toLowerCase() === "ur-pk"
  ) || voices.find(voice =>
    voice.lang.toLowerCase().startsWith("ur")
  ) || null;
}

// جواب اردو میں سنائیں
function speakAnswer() {
  if (!lastAnswer) {
    statusText.textContent =
      "سننے کے لیے کوئی جواب موجود نہیں۔";
    return;
  }

  if (!("speechSynthesis" in window)) {
    statusText.textContent =
      "آپ کے براؤزر میں آواز کی سہولت دستیاب نہیں۔";
    return;
  }

  speechSynthesis.cancel();

  const utterance =
    new SpeechSynthesisUtterance(lastAnswer);

  utterance.lang = "ur-PK";
  utterance.rate = 0.85;
  utterance.pitch = 1;

  const voice = getUrduVoice();

  if (voice) {
    utterance.voice = voice;
  }

  utterance.onend = () => {
    statusText.textContent = "آواز مکمل ہوگئی۔";
  };

  utterance.onerror = () => {
    statusText.textContent =
      "آواز نہیں چل سکی۔ فون کی اردو آواز کی سیٹنگ چیک کریں۔";
  };

  speechSynthesis.speak(utterance);
}

// جواب دوبارہ سننے کا بٹن
$("speakBtn").addEventListener("click", speakAnswer);

// سیٹنگز کھولیں
$("settingsBtn").addEventListener("click", () => {
  $("apiKeyInput").value = getApiKey();
  $("modelInput").value = getModel();

  $("settingsModal").classList.remove("hidden");
});

// سیٹنگز بند کریں
$("closeSettings").addEventListener("click", () => {
  $("settingsModal").classList.add("hidden");
});

// سیٹنگز محفوظ کریں
$("saveSettings").addEventListener("click", () => {
  const key = $("apiKeyInput").value.trim();
  const model = $("modelInput").value.trim();

  if (!key) {
    alert("اے پی آئی کی درج کریں۔");
    return;
  }

  localStorage.setItem("risen_gemini_key", key);

  localStorage.setItem(
    "risen_gemini_model",
    model || "gemini-2.5-flash"
  );

  $("settingsModal").classList.add("hidden");

  statusText.textContent =
    "سیٹنگز محفوظ ہوگئیں۔";
});

// اے پی آئی کی ختم کریں
$("clearKey").addEventListener("click", () => {
  localStorage.removeItem("risen_gemini_key");
  localStorage.removeItem("risen_gemini_model");

  $("apiKeyInput").value = "";

  alert("اے پی آئی کی ختم کردی گئی ہے۔");
});

// جماعت اور گروپ تبدیل ہونے پر مضامین اپ ڈیٹ کریں
classSelect.addEventListener("change", updateSubjects);
groupSelect.addEventListener("change", updateSubjects);
subjectSelect.addEventListener("change", updateBookList);

// ابتدائی مضامین
updateSubjects();

// آف لائن ایپ
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./service-worker.js")
      .catch(error => console.log(error));
  });
}
