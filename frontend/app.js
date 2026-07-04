/**
 * 帝國興衰錄 — 前端遊戲邏輯
 * 串接後端 /api/init 與 /api/next-turn
 */

// ============================================================
// 設定 — 讀取 config.js 中的 API 網址
// ============================================================
const API_BASE = window.__API_BASE__ || "http://localhost:8000";

// ============================================================
// 狀態管理
// ============================================================
const state = {
  character: null,        // 角色完整資料
  stats: null,            // 當前數值
  turn: 0,               // 當前回合
  maxTurns: 20,          // 最大回合
  history: [],           // 歷史紀錄
  currentEvent: null,    // 當前事件
  gameOver: false,
  isLoading: false,
};

// ============================================================
// DOM 參考
// ============================================================
const $ = (id) => document.getElementById(id);

const dom = {
  // 畫面
  menuScreen: $("menu-screen"),
  gameScreen: $("game-screen"),

  // 選單
  initForm: $("init-form"),
  nameInput: $("name"),
  titleInput: $("title"),
  difficultySelect: $("difficulty"),
  backgroundInput: $("background"),
  maxTurnsSelect: $("max-turns"),
  startBtn: $("start-btn"),
  btnText: $("start-btn").querySelector(".btn-text"),
  btnLoader: $("start-btn").querySelector(".btn-loader"),
  bgCount: $("bg-count"),

  // 遊戲頂部
  charName: $("char-name"),
  charTitle: $("char-title"),
  turnCurrent: $("turn-current"),
  turnMax: $("turn-max"),
  statsContainer: $("stats-container"),

  // 遊戲主體
  eraBanner: $("era-banner"),
  eventYear: $("event-year"),
  eventTitle: $("event-title"),
  eventDesc: $("event-desc"),
  choicesContainer: $("choices-container"),
  choicesSection: $("choices-section"),
  customInput: $("custom-input"),
  submitCustom: $("submit-custom"),
  narrativeSection: $("narrative-section"),
  narrativeText: $("narrative-text"),

  // 側欄
  toggleHistory: $("toggle-history"),
  historyPanel: $("history-panel"),
  historyOverlay: $("history-overlay"),
  closeHistory: $("close-history"),
  historyContent: $("history-content"),

  // 遊戲結束
  gameoverModal: $("gameover-modal"),
  modalOverlay: $("modal-overlay"),
  gameoverReason: $("gameover-reason"),
  gameoverStats: $("gameover-stats"),
  restartBtn: $("restart-btn"),

  // Loading
  loadingOverlay: $("loading-overlay"),
};

// ============================================================
// 工具函式
// ============================================================

/** 切換 Loading 狀態 */
function setLoading(loading) {
  state.isLoading = loading;
  dom.loadingOverlay.style.display = loading ? "flex" : "none";
}

/** 切換畫面 */
function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(screenId).classList.add("active");

  // 滾動到頂部
  window.scrollTo(0, 0);
}

/** 格式化數字，確保在 0~100 範圍內 */
function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

/** 根據數值回傳 CSS class */
function getStatColorClass(value) {
  if (value <= 20) return "danger";
  if (value <= 40) return "warning";
  if (value >= 80) return "good";
  return "info";
}

// ============================================================
// 選單畫面 — 字數統計
// ============================================================
dom.backgroundInput.addEventListener("input", () => {
  const len = dom.backgroundInput.value.length;
  dom.bgCount.textContent = `${len} / 500`;
});

// ============================================================
// API 呼叫
// ============================================================

/** 初始化遊戲 (POST /api/init) */
async function initGame(data) {
  const response = await fetch(`${API_BASE}/api/init`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.detail || `HTTP ${response.status}`);
  }

  return response.json();
}

/** 下一回合 (POST /api/next-turn) */
async function nextTurn(data) {
  const response = await fetch(`${API_BASE}/api/next-turn`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.detail || `HTTP ${response.status}`);
  }

  return response.json();
}

// ============================================================
// 選單表單送出
// ============================================================
dom.initForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const name = dom.nameInput.value.trim();
  const title = dom.titleInput.value.trim();
  const difficulty = dom.difficultySelect.value;
  const background = dom.backgroundInput.value.trim();

  if (!name || !title || !background) {
    alert("請填寫所有必填欄位！");
    return;
  }

  // UI 按鈕 Loading
  dom.btnText.style.display = "none";
  dom.btnLoader.style.display = "block";
  dom.startBtn.disabled = true;
  setLoading(true);

  try {
    const result = await initGame({ name, title, difficulty, background });
    state.maxTurns = parseInt(dom.maxTurnsSelect.value, 10) || 20;

    // 儲存角色資料
    state.character = result.character;
    state.stats = result.character.stats;
    state.currentEvent = result.event;
    state.turn = 1;
    state.history = [];

    // 進入遊戲畫面
    enterGameScreen(result);

  } catch (err) {
    alert(`初始化失敗：${err.message}`);
    console.error("Init error:", err);
  } finally {
    dom.btnText.style.display = "inline";
    dom.btnLoader.style.display = "none";
    dom.startBtn.disabled = false;
    setLoading(false);
  }
});

// ============================================================
// 進入遊戲畫面
// ============================================================
function enterGameScreen(initResult) {
  showScreen("game-screen");
  renderGameUI(initResult);
}

// ============================================================
// 渲染遊戲 UI
// ============================================================
function renderGameUI(data) {
  const { character, event } = data;

  // 角色資訊
  dom.charName.textContent = character.name;
  dom.charTitle.textContent = character.title;

  // 回合
  dom.turnCurrent.textContent = state.turn;
  dom.turnMax.textContent = state.maxTurns;

  // 數值條
  renderStats(character.stats);

  // 時代背景
  dom.eraBanner.textContent = event.era_context || "";

  // 事件
  dom.eventYear.textContent = event.year || "";
  dom.eventTitle.textContent = event.title || "";
  dom.eventDesc.textContent = event.description || "";

  // 選項
  renderChoices(event.choices || []);

  // 隱藏敘事區（下一回合才會出現）
  dom.narrativeSection.style.display = "none";

  // 清除自訂輸入
  dom.customInput.value = "";

  // 儲存當前事件
  state.currentEvent = event;
}

/** 渲染數值條 */
function renderStats(stats) {
  dom.statsContainer.innerHTML = "";

  const entries = Object.entries(stats || {});

  entries.forEach(([key, stat]) => {
    const value = stat.value ?? 0;
    const max = stat.max ?? 100;
    const nameCn = stat.name_cn || key;
    const percent = Math.round((value / max) * 100);

    const item = document.createElement("div");
    item.className = "stat-bar-item";

    const label = document.createElement("span");
    label.className = "stat-label";
    label.textContent = nameCn;

    const track = document.createElement("div");
    track.className = "stat-bar-track";

    const fill = document.createElement("div");
    fill.className = `stat-bar-fill ${getStatColorClass(value)}`;
    fill.style.width = `${percent}%`;

    track.appendChild(fill);

    const valSpan = document.createElement("span");
    valSpan.className = "stat-value";
    valSpan.textContent = value;

    item.appendChild(label);
    item.appendChild(track);
    item.appendChild(valSpan);

    dom.statsContainer.appendChild(item);
  });
}

/** 渲染選項按鈕 */
function renderChoices(choices) {
  dom.choicesContainer.innerHTML = "";

  if (!choices || choices.length === 0) {
    dom.choicesSection.style.display = "none";
    return;
  }

  dom.choicesSection.style.display = "block";

  choices.forEach((choice) => {
    const btn = document.createElement("button");
    btn.className = "choice-btn";
    btn.dataset.choiceId = choice.id;

    const textSpan = document.createElement("span");
    textSpan.textContent = choice.text;

    btn.appendChild(textSpan);

    if (choice.hint) {
      const hintSpan = document.createElement("span");
      hintSpan.className = "choice-hint";
      hintSpan.textContent = `💡 ${choice.hint}`;
      btn.appendChild(hintSpan);
    }

    btn.addEventListener("click", () => handleChoice(choice));
    dom.choicesContainer.appendChild(btn);
  });
}

// ============================================================
// 處理玩家選擇
// ============================================================

async function handleChoice(choice) {
  const customInput = dom.customInput.value.trim();

  await processTurn({
    choice_id: choice.id,
    choice_text: choice.text,
    custom_input: customInput || null,
  });
}

dom.submitCustom.addEventListener("click", async () => {
  const customText = dom.customInput.value.trim();
  if (!customText) {
    alert("請輸入自訂行動內容！");
    return;
  }

  await processTurn({
    choice_id: "custom",
    choice_text: customText,
    custom_input: customText,
  });
});

async function processTurn(playerChoice) {
  if (state.isLoading || state.gameOver) return;
  setLoading(true);

  try {
    const requestData = {
      character: state.character,
      current_stats: state.stats,
      event_history: state.history,
      player_choice: playerChoice,
      turn: state.turn,
    };

    const result = await nextTurn(requestData);

    // 記錄歷史
    state.history.push({
      turn: state.turn,
      year: state.currentEvent?.year || "",
      title: state.currentEvent?.title || "",
      choice: playerChoice.choice_text,
    });

    // 更新數值
    if (result.stats_update) {
      const updated = { ...state.stats };
      Object.entries(result.stats_update).forEach(([key, update]) => {
        if (updated[key]) {
          updated[key] = {
            ...updated[key],
            value: clamp(update.new_value ?? updated[key].value),
            change: update.change ?? 0,
            reason: update.reason || "",
          };
        }
      });
      state.stats = updated;
      state.character.stats = updated;
    }

    // 推進回合
    state.turn += 1;

    // 檢查遊戲結束
    if (result.is_game_over) {
      state.gameOver = true;

      // 顯示最終狀態
      dom.turnCurrent.textContent = state.turn - 1;
      renderStats(state.stats);

      // 如果有敘事，顯示
      if (result.narrative) {
        dom.narrativeSection.style.display = "block";
        dom.narrativeText.textContent = result.narrative;
      }

      // 顯示遊戲結束模態框
      setTimeout(() => showGameOver(result), 800);
      return;
    }

    // 檢查是否達到最大回合
    if (state.turn > state.maxTurns) {
      state.gameOver = true;
      dom.turnCurrent.textContent = state.maxTurns;
      renderStats(state.stats);

      if (result.narrative) {
        dom.narrativeSection.style.display = "block";
        dom.narrativeText.textContent = result.narrative;
      }

      setTimeout(() => {
        showGameOver({
          game_over_reason: `你歷經了 ${state.maxTurns} 回合的風雨洗禮，在歷史的長河中留下了屬於自己的傳奇篇章。`,
          is_game_over: true,
        });
      }, 800);
      return;
    }

    // 一般情況：渲染下一回合
    renderGameUI({
      character: state.character,
      event: result.event,
    });

    // 如果有敘事，顯示
    if (result.narrative) {
      dom.narrativeSection.style.display = "block";
      dom.narrativeText.textContent = result.narrative;
    }

    // 滾動到事件頂部
    dom.eventYear.scrollIntoView({ behavior: "smooth", block: "start" });

  } catch (err) {
    alert(`回合推進失敗：${err.message}`);
    console.error("Next turn error:", err);
  } finally {
    setLoading(false);
  }
}

// ============================================================
// 遊戲結束
// ============================================================
function showGameOver(result) {
  dom.gameoverReason.textContent = result.game_over_reason || "歷史到此為止。";

  // 顯示最終數值
  dom.gameoverStats.innerHTML = "";
  const entries = Object.entries(state.stats || {});
  entries.forEach(([key, stat]) => {
    const span = document.createElement("span");
    span.className = "final-stat";
    span.innerHTML = `${stat.name_cn || key}: <strong>${stat.value ?? 0}</strong>`;
    dom.gameoverStats.appendChild(span);
  });

  dom.gameoverModal.style.display = "block";
  dom.modalOverlay.style.display = "block";
}

// ============================================================
// 重新開始
// ============================================================
dom.restartBtn.addEventListener("click", () => {
  // 重置狀態
  state.character = null;
  state.stats = null;
  state.turn = 0;
  state.history = [];
  state.currentEvent = null;
  state.gameOver = false;
  state.isLoading = false;

  // 隱藏模態框
  dom.gameoverModal.style.display = "none";
  dom.modalOverlay.style.display = "none";

  // 回到主選單
  showScreen("menu-screen");
  dom.initForm.reset();
  dom.bgCount.textContent = "0 / 500";
});

// ============================================================
// 歷史紀錄側欄
// ============================================================
dom.toggleHistory.addEventListener("click", () => {
  renderHistory();
  dom.historyPanel.classList.add("open");
  dom.historyOverlay.style.display = "block";
});

dom.closeHistory.addEventListener("click", closeHistoryPanel);
dom.historyOverlay.addEventListener("click", closeHistoryPanel);

function closeHistoryPanel() {
  dom.historyPanel.classList.remove("open");
  dom.historyOverlay.style.display = "none";
}

function renderHistory() {
  dom.historyContent.innerHTML = "";

  if (state.history.length === 0) {
    dom.historyContent.innerHTML = '<p style="color: var(--text-muted); text-align: center; margin-top: 40px;">尚無歷史紀錄</p>';
    return;
  }

  // 反轉顯示（最新的在上面）
  const reversed = [...state.history].reverse();

  reversed.forEach((record) => {
    const item = document.createElement("div");
    item.className = "history-item";

    item.innerHTML = `
      <div class="h-turn">第 ${record.turn} 回合</div>
      <div class="h-year">${record.year || ""}</div>
      <div class="h-title">${record.title || ""}</div>
      <div class="h-choice">➜ ${record.choice}</div>
    `;

    dom.historyContent.appendChild(item);
  });
}

// ============================================================
// 鍵盤捷徑 — Enter 觸發自訂行動
// ============================================================
dom.customInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    dom.submitCustom.click();
  }
});

// ============================================================
// 初始化
// ============================================================
console.log("🏰 帝國興衰錄 — 前端已載入");
console.log(`🔗 後端 API: ${API_BASE}`);