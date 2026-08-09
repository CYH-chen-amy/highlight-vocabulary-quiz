const listElement = document.querySelector("#question-list");
const searchInput = document.querySelector("#search-input");
const visibleCount = document.querySelector("#visible-count");
const totalCount = document.querySelector("#total-count");
const emptyState = document.querySelector("#empty-state");

let allQuestions = [];

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function createQuestionRecords(vocabulary, distractorSets) {
  return vocabulary.map((item, index) => {
    const distractors = distractorSets[item.english] || [];
    const options = [
      { english: item.english, chinese: item.chinese, correct: true },
      ...distractors.map(([english, chinese]) => ({ english, chinese, correct: false })),
    ];
    return {
      number: index + 1,
      chinese: item.chinese,
      english: item.english,
      options,
      searchText: [item.chinese, item.english, ...options.flatMap((option) => [option.english, option.chinese])]
        .join(" ")
        .toLocaleLowerCase("zh-Hant"),
    };
  });
}

function renderQuestions(questions) {
  const letters = ["A", "B", "C", "D"];
  listElement.innerHTML = questions.map((question) => `
    <article class="question-card">
      <div class="question-number">${String(question.number).padStart(3, "0")}</div>
      <div>
        <p class="question-label">請選出正確的英文</p>
        <h2>${escapeHtml(question.chinese)}</h2>
        <ol class="option-list">
          ${question.options.map((option, optionIndex) => `
            <li class="option-item${option.correct ? " correct" : ""}">
              <span class="option-letter">${letters[optionIndex]}</span>
              <span class="option-copy">
                <strong>${escapeHtml(option.english)}</strong>
                <small>${escapeHtml(option.chinese)}</small>
              </span>
              ${option.correct ? '<span class="answer-tag">正確答案</span>' : ""}
            </li>`).join("")}
        </ol>
      </div>
    </article>`).join("");

  visibleCount.textContent = `顯示 ${questions.length} / ${allQuestions.length} 題`;
  emptyState.hidden = questions.length !== 0;
}

function filterQuestions() {
  const query = searchInput.value.trim().toLocaleLowerCase("zh-Hant");
  const filtered = query
    ? allQuestions.filter((question) => question.searchText.includes(query))
    : allQuestions;
  renderQuestions(filtered);
}

Promise.all([
  fetch("./quiz-data.json").then((response) => {
    if (!response.ok) throw new Error("題庫載入失敗");
    return response.json();
  }),
  fetch("./quiz-distractors.json").then((response) => {
    if (!response.ok) throw new Error("選項載入失敗");
    return response.json();
  }),
])
  .then(([vocabulary, distractorSets]) => {
    allQuestions = createQuestionRecords(vocabulary, distractorSets);
    totalCount.textContent = String(allQuestions.length);
    renderQuestions(allQuestions);
    searchInput.addEventListener("input", filterQuestions);
  })
  .catch(() => {
    listElement.innerHTML = '<p class="empty-state">題目載入失敗，請重新整理頁面。</p>';
    visibleCount.textContent = "載入失敗";
  });
