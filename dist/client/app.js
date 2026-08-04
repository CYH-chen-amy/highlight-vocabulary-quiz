const stage = document.querySelector("#stage");
let vocabulary = [];
let distractorSets = {};
let questions = [];
let index = 0;
let selected = null;
let score = 0;
let mistakes = [];

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function buildQuestions() {
  return shuffle(vocabulary).map((item) => {
    const configured = distractorSets[item.english] || [];
    const fallback = shuffle(
      vocabulary.filter((candidate) =>
        candidate.english !== item.english && candidate.chinese !== item.chinese),
    ).slice(0, 3).map((candidate) => [candidate.english, candidate.chinese]);
    const distractors = configured.length === 3 ? configured : fallback;
    const optionMeanings = Object.fromEntries([
      [item.english, item.chinese],
      ...distractors,
    ]);
    return {
      ...item,
      options: shuffle([item.english, ...distractors.map(([english]) => english)]),
      optionMeanings,
    };
  });
}

function playCorrectSound() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  const context = new AudioContextClass();
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.17, context.currentTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.48);
  gain.connect(context.destination);
  [659.25, 987.77].forEach((frequency, noteIndex) => {
    const oscillator = context.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    oscillator.connect(gain);
    oscillator.start(context.currentTime + noteIndex * 0.09);
    oscillator.stop(context.currentTime + 0.5);
  });
  window.setTimeout(() => context.close(), 650);
}

function renderIntro() {
  stage.innerHTML = `
    <section class="intro-card">
      <div class="highlighter-label">只考螢光筆重點</div>
      <h1>準備好，把重點<br>變成你的實力了嗎？</h1>
      <p class="intro-copy">共 <strong>${vocabulary.length}</strong> 題，每題四個選項。題目與選項都會重新打亂，作答後立即顯示對錯。</p>
      <div class="feature-row" aria-label="測驗功能"><span>即時回饋</span><span>答對音效</span><span>錯題整理</span></div>
      <button class="primary-button" id="start-button">開始測驗 <span aria-hidden="true">→</span></button>
      <p class="keyboard-hint">電腦可按 1–4 作答、Enter 下一題</p>
    </section>`;
  document.querySelector("#start-button").addEventListener("click", startQuiz);
}

function startQuiz() {
  questions = buildQuestions();
  index = 0;
  selected = null;
  score = 0;
  mistakes = [];
  renderQuestion();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderQuestion() {
  const question = questions[index];
  const progress = ((index + 1) / questions.length) * 100;
  stage.innerHTML = `
    <section class="quiz-wrap">
      <div class="progress-meta"><span>QUESTION ${String(index + 1).padStart(3, "0")}</span><span>${index + 1} / ${questions.length}</span></div>
      <div class="progress-track" aria-label="測驗進度 ${Math.round(progress)}%"><div class="progress-fill" style="width:${progress}%"></div></div>
      <article class="question-card">
        <p class="prompt">請選出正確的英文</p>
        <h1 class="chinese-word">${escapeHtml(question.chinese)}</h1>
        <div class="options-grid">
          ${question.options.map((option, optionIndex) => `
            <button class="option-button" data-option="${optionIndex}">
              <span class="option-key">${optionIndex + 1}</span><span>${escapeHtml(option)}</span>
            </button>`).join("")}
        </div>
        <div id="feedback-slot"></div>
      </article>
    </section>`;
  document.querySelectorAll("[data-option]").forEach((button) => {
    button.addEventListener("click", () => answer(Number(button.dataset.option)));
  });
}

function answer(optionIndex) {
  if (selected !== null) return;
  const question = questions[index];
  selected = question.options[optionIndex];
  const correct = selected === question.english;
  if (correct) {
    score += 1;
    playCorrectSound();
  } else {
    mistakes.push({ ...question, selected });
  }

  document.querySelectorAll("[data-option]").forEach((button) => {
    const option = question.options[Number(button.dataset.option)];
    button.disabled = true;
    if (option === question.english) {
      button.classList.add("correct");
      button.insertAdjacentHTML("beforeend", '<span class="state-icon">✓</span>');
    } else if (option === selected) {
      button.classList.add("wrong");
      button.insertAdjacentHTML("beforeend", '<span class="state-icon">×</span>');
    } else {
      button.classList.add("muted");
    }
  });

  document.querySelector("#feedback-slot").innerHTML = `
    <div class="feedback ${correct ? "feedback-correct" : "feedback-wrong"}" role="status">
      <div class="feedback-heading">
        <span class="feedback-icon">${correct ? "✓" : "×"}</span>
        <div><strong>${correct ? "答對了！" : "答錯了"}</strong>${correct ? "" : `<p>正確答案是 <b>${escapeHtml(question.english)}</b></p>`}</div>
      </div>
      <div class="meaning-list">
        ${question.options.map((option) => `<p class="${option === question.english ? "answer-meaning" : ""}"><span>${escapeHtml(option)}</span><span>${escapeHtml(question.optionMeanings[option] ?? "")}</span></p>`).join("")}
      </div>
      <button class="next-button" id="next-button">${index === questions.length - 1 ? "查看成績" : "下一題"} <span aria-hidden="true">→</span></button>
    </div>`;
  const nextButton = document.querySelector("#next-button");
  nextButton.addEventListener("click", nextQuestion);
  nextButton.focus();
}

function nextQuestion() {
  if (selected === null) return;
  if (index === questions.length - 1) {
    renderResult();
  } else {
    index += 1;
    selected = null;
    renderQuestion();
  }
}

function renderResult() {
  const percentage = Math.round((score / questions.length) * 100);
  const message = percentage >= 90 ? "太厲害了，螢光筆重點幾乎都記住了！"
    : percentage >= 75 ? "很不錯，再複習錯題就更穩了！"
    : percentage >= 60 ? "已經掌握大半，照著錯題清單複習吧！"
    : "完成就是進步，先從錯題清單慢慢攻克！";
  const mistakesHtml = mistakes.length ? `
    <div class="mistakes-section">
      <div class="mistakes-title"><h2>需要再複習的單字</h2><span>${mistakes.length} WORDS</span></div>
      <div class="mistakes-list">${mistakes.map((item, mistakeIndex) => `
        <article class="mistake-item"><span class="mistake-number">${String(mistakeIndex + 1).padStart(2, "0")}</span><div>
          <h3>${escapeHtml(item.english)}</h3><p>${escapeHtml(item.chinese)}</p><small>你選了：${escapeHtml(item.selected)}</small>
        </div></article>`).join("")}</div>
    </div>` : '<div class="perfect-card">全部答對，這份螢光筆單字已經完全掌握！</div>';
  stage.innerHTML = `
    <section class="result-card">
      <div class="score-ring" style="--score:${percentage * 3.6}deg"><div><strong>${percentage}</strong><span>分</span></div></div>
      <p class="result-kicker">測驗完成</p><h1>${message}</h1>
      <p class="score-detail">答對 ${score} 題・答錯 ${mistakes.length} 題・共 ${questions.length} 題</p>
      ${mistakesHtml}
      <button class="primary-button result-restart" id="restart-button">重新挑戰 <span aria-hidden="true">↻</span></button>
    </section>`;
  document.querySelector("#restart-button").addEventListener("click", startQuiz);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

window.addEventListener("keydown", (event) => {
  if (!questions.length || !document.querySelector(".quiz-wrap")) return;
  if (selected === null && ["1", "2", "3", "4"].includes(event.key)) answer(Number(event.key) - 1);
  else if (selected !== null && event.key === "Enter") nextQuestion();
});

Promise.all([
  fetch("./quiz-data.json").then((response) => response.json()),
  fetch("./quiz-distractors.json").then((response) => response.json()),
])
  .then(([data, customDistractors]) => {
    vocabulary = data;
    distractorSets = customDistractors;
    renderIntro();
  })
  .catch(() => { stage.innerHTML = '<section class="intro-card"><h1>題庫載入失敗，請重新整理頁面。</h1></section>'; });
