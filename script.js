
const $ = id => document.getElementById(id);

const classSelect = $("classSelect");
const groupSelect = $("groupSelect");
const subjectSelect = $("subjectSelect");
const languageSelect = $("languageSelect");
const chatBox = $("chatBox");
const questionInput = $("questionInput");
const statusText = $("status");

let lastAnswer = "";
let lastUrdu = "";
let lastEnglish = "";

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

function addMessage(text, type, language = "") {
  const message = document.createElement("div");

  message.className = "message " + type +
    (language ? " " + language : "");

  message.textContent = text;

  if (language === "english") {
    message.dir = "ltr";
    message.style.textAlign = "left";
  } else {
    message.dir = "rtl";
    message.style.textAlign = "right";
  }

  chatBox.appendChild(message);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function getApiKey() {
  return localStorage.getItem("risen_gemini_key") || "";
}

function getModel() {
  return localStorage.getItem("risen_gemini_model") ||
    "gemini-3.5-flash-lite";
}

function makePrompt(question) {
  const grade = classSelect.value;
  const group = groupSelect.value;
  const subject = subjectSelect.value;
  const language = languageSelect.value;

  let instructions = "";

  if (language === "ur") {
    instructions = `
صرف صاف، آسان اور مکمل اردو میں جواب دیں۔
انگریزی جملے شامل نہ کریں۔
ضروری سائنسی اصطلاح کا English نام قوسین میں لکھ سکتے ہیں۔
`;
  } else if (language === "en") {
    instructions = `
Answer completely in clear, simple English.
Do not mix Urdu sentences into the English answer.
`;
  } else {
    instructions = `
جواب دو الگ حصوں میں دیں۔

[URDU]
پہلے مکمل جواب آسان اور صاف اردو میں لکھیں۔
اردو کے جملوں میں غیر ضروری English الفاظ نہ ملائیں۔
[/URDU]

[ENGLISH]
اس کے بعد اسی جواب کی مکمل وضاحت آسان English میں لکھیں۔
[/ENGLISH]

دونوں زبانوں کو ایک ہی پیراگراف میں ہرگز نہ ملائیں۔
اردو اور English الگ الگ رکھیں۔
`;
  }

  return `
آپ The Risen High School کے ایک ماہر اور مہربان اسکول ٹیچر ہیں۔

طالب علم کی جماعت: ${grade}
گروپ: ${group}
مضمون: ${subject}

جواب جماعت کے معیار کے مطابق دیں۔
${instructions}

جواب کے اصول:
1. سوال کو اچھی طرح سمجھ کر جواب دیں۔
2. عنوانات اور چھوٹے پیراگراف استعمال کریں۔
3. مشکل الفاظ کی آسان وضاحت کریں۔
4. مثالیں دیں جہاں ضروری ہوں۔
5. ریاضی اور سائنس میں مکمل طریقہ حل لکھیں۔
6. غیر مصدقہ کتابی صفحہ نمبر یا حوالہ نہ بنائیں۔
7. جواب میں غیر ضروری علامات اور بے ترتیب زبان استعمال نہ کریں۔
8. صرف متعلقہ سوال کا جواب دیں۔

طالب علم کا سوال:
${question}
`;
}

function extractSections(text) {
  const urduMatch = text.match(/\[URDU\]([\s\S]*?)\[\/URDU\]/i);
  const englishMatch = text.match(/\[ENGLISH\]([\s\S]*?)\[\/ENGLISH\]/i);

  if (urduMatch || englishMatch) {
    return {
      urdu: urduMatch ? urduMatch[1].trim() : "",
      english: englishMatch ? englishMatch[1].trim() : ""
    };
  }

  return {
    urdu: text.trim(),
    english: ""
  };
}

function cleanText(text) {
  return text
    .replace(/\*\*/g, "")
    .replace(/^\s*#{1,6}\s*/gm, "")
    .replace(/\[URDU\]|\[\/URDU\]|\[ENGLISH\]|\[\/ENGLISH\]/gi, "")
    .trim();
}

async function sendQuestion() {
  const question = questionInput.value.trim();

  if (!question) {
    statusText.textContent = "براہ کرم اپنا سوال لکھیں یا بولیں۔";
    return;
  }

  const apiKey = getApiKey();

  if (!apiKey) {
    statusText.textContent = "Settings میں API Key درج کریں۔";
    $("settingsModal").classList.remove("hidden");
    return;
  }

  addMessage(question, "user");
  questionInput.value = "";

  statusText.textContent = "AI ٹیچر جواب تیار کر رہا ہے...";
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
          maxOutputTokens: 3000,
          temperature: 0.3
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error?.message || "Gemini API سے جواب موصول نہیں ہوا۔"
      );
    }

    const rawAnswer = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("\n")
      .trim();

    if (!rawAnswer) {
      throw new Error("AI نے خالی جواب دیا۔");
    }

    const sections = extractSections(rawAnswer);

    lastUrdu = cleanText(sections.urdu);
    lastEnglish = cleanText(sections.english);

    if (languageSelect.value === "both") {
      if (lastUrdu) {
        addMessage("اردو جواب\n\n" + lastUrdu, "ai", "urdu");
      }

      if (lastEnglish) {
        addMessage("English Explanation\n\n" + lastEnglish, "ai", "english");
      }

      if (!lastEnglish && !lastUrdu) {
        addMessage(cleanText(rawAnswer), "ai", "urdu");
      }
    } else {
      lastUrdu = cleanText(rawAnswer);
      lastEnglish = "";

      addMessage(lastUrdu, "ai",
        languageSelect.value === "en" ? "english" : "urdu");
    }

    lastAnswer = [lastUrdu, lastEnglish].filter(Boolean).join("\n\n");

    statusText.textContent = "جواب مکمل ہوگیا۔ اب آواز میں سنایا جا رہا ہے۔";

    // جواب آنے کے بعد خودکار آواز
    speakAnswer();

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

// مائیک سے سوال
$("micBtn").addEventListener("click", () => {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    statusText.textContent =
      "Voice Input کے لیے Chrome براؤزر استعمال کریں۔";
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "ur-PK";
  recognition.interimResults = false;
  recognition.continuous = false;

  statusText.textContent = "اب اپنا سوال بولیں۔";

  recognition.onresult = event => {
    questionInput.value = event.results[0][0].transcript;
    statusText.textContent =
      "سوال لکھ دیا گیا ہے۔ اب سوال بھیجیں دبائیں۔";
  };

  recognition.onerror = event => {
    statusText.textContent = "مائیک کی خرابی: " + event.error;
  };

  recognition.start();
});

// اردو اور English کے لیے آواز کا انتخاب
function getVoice(language) {
  const voices = speechSynthesis.getVoices();

  if (language === "ur") {
    return voices.find(v => v.lang.toLowerCase() === "ur-pk") ||
      voices.find(v => v.lang.toLowerCase().startsWith("ur")) ||
      null;
  }

  return voices.find(v => v.lang.toLowerCase() === "en-us") ||
    voices.find(v => v.lang.toLowerCase().startsWith("en")) ||
    null;
}

function speakPart(text, language) {
  return new Promise(resolve => {
    if (!text.trim()) {
      resolve();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = language === "ur" ? "ur-PK" : "en-US";
    utterance.rate = 0.85;

    const voice = getVoice(language);

    if (voice) {
      utterance.voice = voice;
    }

    utterance.onend = resolve;
    utterance.onerror = resolve;

    speechSynthesis.speak(utterance);
  });
}

async function speakAnswer() {
  if (!lastAnswer) {
    statusText.textContent = "سننے کے لیے جواب موجود نہیں۔";
    return;
  }

  if (!("speechSynthesis" in window)) {
    statusText.textContent =
      "آپ کے براؤزر میں آواز سنانے کی سہولت دستیاب نہیں۔";
    return;
  }

  speechSynthesis.cancel();

  try {
    if (lastUrdu) {
      await speakPart(lastUrdu, "ur");
    }

    if (lastEnglish) {
      await speakPart(lastEnglish, "en");
    }

    statusText.textContent = "آواز مکمل ہوگئی۔";
  } catch (error) {
    statusText.textContent = "آواز چلانے میں مسئلہ پیش آیا۔";
  }
}

$("speakBtn").addEventListener("click", speakAnswer);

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
  localStorage.setItem(
    "risen_gemini_model",
    model || "gemini-3.5-flash-lite"
  );

  $("settingsModal").classList.add("hidden");
  statusText.textContent = "Settings محفوظ ہوگئیں۔";
});

$("clearKey").addEventListener("click", () => {
  localStorage.removeItem("risen_gemini_key");
  localStorage.removeItem("risen_gemini_model");

  $("apiKeyInput").value = "";
  alert("API Key اس براؤزر سے ختم ہوگئی۔");
});

classSelect.addEventListener("change", updateSubjects);
groupSelect.addEventListener("change", updateSubjects);
subjectSelect.addEventListener("change", updateBookList);

updateSubjects();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js")
      .catch(error => console.log(error));
  });
}
