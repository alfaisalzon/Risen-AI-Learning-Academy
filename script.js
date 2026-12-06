
const $ = id => document.getElementById(id);

const classSelect = $("classSelect");
const groupSelect = $("groupSelect");
const subjectSelect = $("subjectSelect");
const chatBox = $("chatBox");
const questionInput = $("questionInput");
const statusText = $("status");

let lastAnswer = "";

/* مضامین */
function updateSubjects() {
  const grade = classSelect.value;
  const group = groupSelect.value;
  const subjects = window.RISEN_BOOKS?.[grade]?.[group] || [];

  subjectSelect.innerHTML = "";

  subjects.forEach(subject => {
    const option = document.createElement("option");
    option.value = subject;
    option.textContent = subject;
    subjectSelect.appendChild(option);
  });

  updateBookList();
}

/* کتابوں کی فہرست */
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

/* پیغام دکھائیں */
function addMessage(text, type) {
  const message = document.createElement("div");

  message.className = "message " + type;
  message.textContent = text;
  message.dir = "rtl";
  message.style.textAlign = "right";
  message.style.whiteSpace = "pre-wrap";

  chatBox.appendChild(message);
  chatBox.scrollTop = chatBox.scrollHeight;
}

/* اے پی آئی کی */
function getApiKey() {
  return localStorage.getItem("risen_gemini_key") || "";
}

/* ماڈل */
function getModel() {
  return localStorage.getItem("risen_gemini_model") ||
    "gemini-2.5-flash";
}

/* اردو میں جواب دینے کی ہدایات */
function makePrompt(question) {
  return `
آپ دی رائزن ہائی اسکول کے اردو میڈیم کے ماہر استاد ہیں۔

جماعت: ${classSelect.value}
گروپ: ${groupSelect.value}
مضمون: ${subjectSelect.value}

سخت ہدایات:

1۔ جواب صرف اردو زبان اور اردو رسم الخط میں لکھیں۔
2۔ انگریزی کے حروف A سے Z تک استعمال نہ کریں۔
3۔ انگریزی عنوان، لفظ، جملہ یا ترجمہ نہ لکھیں۔
4۔ مشکل اصطلاحات کے آسان اردو متبادل استعمال کریں۔
5۔ جواب مکمل، واضح اور تعلیمی معیار کے مطابق ہو۔
6۔ مناسب اردو عنوانات اور پیراگراف بنائیں۔
7۔ ریاضی کے سوالات مرحلہ وار حل کریں۔
8۔ سائنس کے سوالات آسان مثالوں سے سمجھائیں۔
9۔ غلط یا غیر مصدقہ کتابی حوالہ نہ بنائیں۔
10۔ جواب میں انگریزی رسم الخط کا کوئی حرف نہ ہو۔
11۔ ضرورت کے مطابق اعداد اور ریاضی کی علامتیں استعمال کرسکتے ہیں۔

طالب علم کا سوال:
${question}

صرف اردو رسم الخط میں جواب دیں۔
`;
}

/* جیمنی سے جواب */
async function askAI(prompt) {
  const apiKey = getApiKey();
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
        parts: [{ text: prompt }]
      }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 3000
      }
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error?.message || "اے آئی سے جواب حاصل نہیں ہوسکا۔"
    );
  }

  const answer = data.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("\n")
    .trim();

  if (!answer) {
    throw new Error("استاد کی طرف سے جواب موصول نہیں ہوا۔");
  }

  return answer;
}

/* غیر ضروری فارمیٹنگ ختم کریں */
function cleanAnswer(answer) {
  return answer
    .replace(/\*\*/g, "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`/g, "")
    .replace(/\[URDU\]|\[\/URDU\]|\[ENGLISH\]|\[\/ENGLISH\]/gi, "")
    .trim();
}

/* انگریزی حروف کی جانچ */
function containsEnglish(answer) {
  return /[A-Za-z]/.test(answer);
}

/* انگریزی جواب کو اردو میں تبدیل کریں */
async function convertToUrdu(answer) {
  statusText.textContent =
    "جواب کو مکمل اردو میں تبدیل کیا جا رہا ہے...";

  const prompt = `
آپ اردو زبان کے ماہر مترجم ہیں۔

نیچے دیے گئے جواب کو مکمل طور پر آسان اور واضح اردو میں دوبارہ لکھیں۔

سخت اصول:
1۔ صرف اردو رسم الخط استعمال کریں۔
2۔ انگریزی حروف A سے Z تک بالکل استعمال نہ کریں۔
3۔ ہر انگریزی لفظ کا مناسب اردو متبادل لکھیں۔
4۔ انگریزی عنوانات اور جملے بھی اردو میں تبدیل کریں۔
5۔ جواب کا اصل مطلب اور معلومات برقرار رکھیں۔
6۔ صرف اردو متن لکھیں۔
7۔ کوئی انگریزی ترجمہ یا اضافی وضاحت نہ دیں۔

جواب:
${answer}
`;

  return cleanAnswer(await askAI(prompt));
}

/* سوال بھیجیں */
async function sendQuestion() {
  const question = questionInput.value.trim();

  if (!question) {
    statusText.textContent =
      "براہ کرم پہلے اپنا سوال لکھیں یا بولیں۔";
    return;
  }

  const apiKey = getApiKey();

  if (!apiKey) {
    statusText.textContent =
      "پہلے سیٹنگز میں اے پی آئی کی درج کریں۔";

    $("settingsModal").classList.remove("hidden");
    return;
  }

  addMessage(question, "user");
  questionInput.value = "";

  statusText.textContent = "استاد جواب تیار کر رہا ہے...";
  $("sendBtn").disabled = true;

  try {
    let answer = cleanAnswer(
      await askAI(makePrompt(question))
    );

    /* اگر انگریزی حروف ہوں تو اردو میں دوبارہ لکھیں */
    if (containsEnglish(answer)) {
      answer = await convertToUrdu(answer);
    }

    /* حتمی جانچ */
    if (!answer || containsEnglish(answer)) {
      throw new Error(
        "مکمل اردو جواب تیار نہیں ہوسکا۔ براہ کرم دوبارہ کوشش کریں۔"
      );
    }

    lastAnswer = answer;
    addMessage(answer, "ai");

    statusText.textContent =
      "جواب مکمل اردو میں تیار ہوگیا۔";

  } catch (error) {
    statusText.textContent =
      "خرابی: " + error.message;

  } finally {
    $("sendBtn").disabled = false;
  }
}

/* سوال بھیجنے کا بٹن */
$("sendBtn").addEventListener("click", sendQuestion);

/* انٹر سے سوال بھیجیں */
questionInput.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendQuestion();
  }
});

/* مائیک سے سوال */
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

  statusText.textContent =
    "اب اردو میں اپنا سوال بولیں۔";

  recognition.onresult = event => {
    questionInput.value =
      event.results[0][0].transcript;

    statusText.textContent =
      "آپ کا سوال لکھ دیا گیا ہے۔ اب سوال بھیجیں۔";
  };

  recognition.onerror = () => {
    statusText.textContent =
      "مائیک میں مسئلہ ہے۔ اجازت اور انٹرنیٹ چیک کریں۔";
  };

  recognition.start();
});

/* اردو آواز تلاش کریں */
function getUrduVoice() {
  const voices = window.speechSynthesis.getVoices();

  return voices.find(voice =>
    voice.lang.toLowerCase() === "ur-pk"
  ) || voices.find(voice =>
    voice.lang.toLowerCase().startsWith("ur")
  ) || null;
}

/* جواب سنائیں */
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

  window.speechSynthesis.cancel();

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
      "آواز نہیں چل سکی۔ فون کی اردو آواز کی سہولت چیک کریں۔";
  };

  window.speechSynthesis.speak(utterance);
}

/* آواز کا بٹن */
$("speakBtn").addEventListener("click", speakAnswer);

/* سیٹنگز کھولیں */
$("settingsBtn").addEventListener("click", () => {
  $("apiKeyInput").value = getApiKey();
  $("modelInput").value = getModel();

  $("settingsModal").classList.remove("hidden");
});

/* سیٹنگز بند کریں */
$("closeSettings").addEventListener("click", () => {
  $("settingsModal").classList.add("hidden");
});

/* سیٹنگز محفوظ کریں */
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

  statusText.textContent = "سیٹنگز محفوظ ہوگئیں۔";
});

/* اے پی آئی کی ختم کریں */
$("clearKey").addEventListener("click", () => {
  localStorage.removeItem("risen_gemini_key");
  localStorage.removeItem("risen_gemini_model");

  $("apiKeyInput").value = "";
  $("modelInput").value = "gemini-2.5-flash";

  statusText.textContent =
    "محفوظ شدہ اے پی آئی کی ختم کردی گئی ہے۔";
});

/* جماعت، گروپ اور مضمون */
classSelect.addEventListener("change", updateSubjects);
groupSelect.addEventListener("change", updateSubjects);
subjectSelect.addEventListener("change", updateBookList);

/* ابتدائی فہرست */
updateSubjects();

/* سروس ورکر */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./service-worker.js")
      .catch(error => console.log("Service Worker:", error));
  });
}
