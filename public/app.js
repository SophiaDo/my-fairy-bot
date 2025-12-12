// app.js - 整合 LLM 串接、複利試算、165 資訊與 CoT 代理人演示

// =========================================================
// 📌 伺服器連線設定 (必須定義在最上方，確保全域可用)
// 確保這裡的埠號與您的 Node.js 伺服器 (server.js) 一致
// const BACKEND_URL = "http://localhost:3001";

// 🟢改成：(變成空字串，代表「跟目前網頁同一個網域」)
const BACKEND_URL = "";
// =========================================================

// =========================================================
// 1. 暖心對話 (Chat) 功能邏輯
// =========================================================
const chatWindow = document.getElementById("chatWindow");
const chatInput = document.getElementById("chatInput");
const sendBtn = document.getElementById("sendMsg");
const fillSampleBtn = document.getElementById("fillSample");
const clearChatBtn = document.getElementById("clearChat");

function appendMessage({ from, text }) {
  const msg = document.createElement("div");
  msg.classList.add("chat-msg");
  if (from === "user") {
    msg.classList.add("chat-msg-user");
  } else {
    msg.classList.add("chat-msg-fairy");
  }

  const avatar = document.createElement("div");
  avatar.classList.add("chat-avatar");
  if (from === "user") avatar.classList.add("user");
  avatar.textContent = from === "user" ? "👤" : "🧚‍♀️";

  const bubble = document.createElement("div");
  bubble.classList.add("chat-bubble");

  const name = document.createElement("div");
  name.classList.add("chat-name");
  name.textContent = from === "user" ? "我" : "彩虹仙子";

  const body = document.createElement("div");
  body.classList.add("chat-text");
  body.innerHTML = text.replace(/\n/g, '<br>');

  bubble.appendChild(name);
  bubble.appendChild(body);

  msg.appendChild(avatar);
  msg.appendChild(bubble);

  chatWindow.appendChild(msg);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

// ⭐⭐⭐ 【修正點 1】: 將模擬邏輯替換為真實 API 呼叫 (Chat) ⭐⭐⭐
/**
 * 💡 實際串接 LLM 的函式：透過 fetch 呼叫後端 Proxy 服務
 */
async function getFairyReplyFromLLM(rawText) {
  const response = await fetch(`${BACKEND_URL}/api/fairy-reply`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ rawText: rawText }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Unknown server error' }));
    if (response.status === 503) {
        throw new Error(`AI 服務未啟動。請確認伺服器終端機輸出，並檢查 API Key 是否設定正確。`);
    }
    throw new Error(`後端伺服器回應錯誤: ${errorData.error || response.statusText}`);
  }

  const data = await response.json();
  return data.reply; 
}
// ⭐⭐⭐ 修正點 1 結束 ⭐⭐⭐

sendBtn.addEventListener("click", async () => {
  const raw = chatInput.value.trim();
  if (!raw) {
    alert("先輸入你想練習說的那句話喔！");
    return;
  }
  
  appendMessage({ from: "user", text: raw });
  chatInput.value = "";
  
  sendBtn.disabled = true;
  const originalText = sendBtn.innerHTML;
  sendBtn.innerHTML = '<span class="btn-icon">⏳</span> 思考中...'; 
  
  try {
    const reply = await getFairyReplyFromLLM(raw);
    appendMessage({ from: "fairy", text: reply });
  } catch (error) {
    // 這裡顯示錯誤訊息，幫助除錯
    appendMessage({ from: "fairy", text: `系統忙碌中或連線錯誤: ${error.message}` });
  } finally {
    sendBtn.disabled = false;
    sendBtn.innerHTML = originalText;
  }
});

fillSampleBtn.addEventListener("click", () => {
  chatInput.value = "你把家裡當旅館嗎？每天都那麼晚回來，一點也不替家裡著想。";
});

clearChatBtn.addEventListener("click", () => {
  chatWindow.innerHTML = '<div class="chat-msg chat-msg-fairy"><div class="chat-avatar">🧚‍♀️</div><div class="chat-bubble"><div class="chat-name">彩虹仙子</div><div class="chat-text">歡迎回來！請告訴我您想練習的情境，我會引導您將「指責」轉化為「我訊息」喔！</div></div></div>';
});


// =========================================================
// 2. Two-Stage CoT 美食搜尋代理 (Food Agent) - 真實串接
// (此區塊邏輯是正確的，不需要修改)
// =========================================================
const foodPromptInput = document.getElementById("foodPrompt");
const runFoodAgentBtn = document.getElementById("runFoodAgent");
const stageOneOutput = document.getElementById("stageOneOutput");
const stageTwoOutput = document.getElementById("stageTwoOutput");
const agentStatus = document.getElementById("agentStatus");

// 新增一個真實呼叫 CoT API 的函式
// app.js (檢查此函式)
async function runCotAgent(prompt) {
    // 檢查這裡是否使用了 BACKEND_URL 變數
    const response = await fetch(`${BACKEND_URL}/api/cot-agent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt }),
    });

    if (!response.ok) {
        // 確保這裡能夠處理非 200 的錯誤回應
        const errorData = await response.json().catch(() => ({ error: 'Unknown server error' }));
        throw new Error(`後端伺服器回應錯誤: ${errorData.error || response.statusText}`);
    }

    return response.json(); // 返回 { stageOneOutput, stageTwoOutput }
}


runFoodAgentBtn.addEventListener("click", async () => {
    const prompt = foodPromptInput.value.trim();
    if (!prompt) return alert("請輸入美食需求！");

    // UI 設置為處理中
    runFoodAgentBtn.disabled = true;
    const originalText = runFoodAgentBtn.textContent;
    runFoodAgentBtn.textContent = "🤖 Agent 正在執行任務...";
    stageOneOutput.textContent = "⏳ [Stage 1] 正在連線後端並執行 Chain of Thought 思考...";
    stageTwoOutput.textContent = "⏳ [Stage 2] 等待思考結果...";
    stageOneOutput.style.background = "#f1f5f9";
    stageTwoOutput.style.background = "#dcfce7";
    agentStatus.textContent = "正在向 AI 代理人發送指令...";

    try {
        // 呼叫後端 API
        const result = await runCotAgent(prompt);

        // 階段 1：顯示思考過程
        stageOneOutput.textContent = result.stageOneOutput;
        agentStatus.textContent = "思考完成，正在生成最終貼文...";
        
        // 階段 2：顯示最終輸出
        await new Promise(r => setTimeout(r, 500)); 
        stageTwoOutput.textContent = result.stageTwoOutput;
        agentStatus.textContent = "✅ 任務完成！";

    } catch (error) {
        console.error("CoT Agent 執行失敗:", error);
        stageOneOutput.textContent = "❌ 錯誤：無法從後端獲取回應。請檢查 server.js 終端機和 API Key。";
        stageTwoOutput.textContent = "錯誤訊息：" + error.message;
        agentStatus.textContent = "❌ 任務失敗";
    } finally {
        runFoodAgentBtn.disabled = false;
        runFoodAgentBtn.textContent = originalText;
    }
});

// =========================================================
// 3. 複利雪球模擬器 (Finance) 邏輯 - 修正 ID 對應
// =========================================================

// 取得 Inputs (注意 ID 與 index.html 必須一致)
const lumpInput = document.getElementById("lumpSum");
const monthlyInput = document.getElementById("monthlyAmount"); // HTML ID 已改為 monthlyAmount
const rateInput = document.getElementById("annualRate");       // HTML ID 已改為 annualRate
const yearsInput = document.getElementById("years");

// 取得 Display Elements
const totalPrincipalEl = document.getElementById("totalPrincipal");
const finalAmountEl = document.getElementById("finalAmount");
const totalGainEl = document.getElementById("totalGain");
const growthMultipleEl = document.getElementById("growthMultiple");

const lumpDisplay = document.getElementById("lumpSumDisplay");
const monthlyDisplay = document.getElementById("monthlyAmountDisplay");
const rateDisplay = document.getElementById("annualRateDisplay");
const yearsDisplay = document.getElementById("yearsDisplay");

const canvas = document.getElementById("snowballChart");
const ctx = canvas.getContext("2d");

function formatCurrency(num) {
  return new Intl.NumberFormat("zh-TW", {
    style: "currency",
    currency: "TWD",
    maximumFractionDigits: 0,
  }).format(num);
}

function formatNumber(num) {
    return new Intl.NumberFormat("zh-TW").format(num);
}

function computeSeries() {
  const lump = parseFloat(lumpInput.value) * 10000 || 0; // 單位：萬元 -> 元
  const monthly = parseFloat(monthlyInput.value) * 1000 || 0; // 單位：千元 -> 元
  const rateY = parseFloat(rateInput.value) || 0;
  const years = parseInt(yearsInput.value, 10) || 1;

  const months = years * 12;
  const r = rateY / 100 / 12;

  let principal = lump;
  let total = lump;
  const pointsPrincipal = [];
  const pointsTotal = [];

  for (let m = 0; m <= months; m++) {
    // 紀錄點 (每12個月或第一個月)
    if (m % 12 === 0 || m === 0) {
        pointsPrincipal.push({ x: m / 12, y: principal });
        pointsTotal.push({ x: m / 12, y: total });
    }
    
    if (m < months) { // 最後一個月不需再投入計算
        principal += monthly;
        total = (total + monthly) * (1 + r);
    }
  }

  return { pointsPrincipal, pointsTotal, principal, total, years };
}

function drawChart() {
  const { pointsPrincipal, pointsTotal, principal, total, years } = computeSeries();

  // 更新文字摘要
  const gain = total - principal;
  const multiple = principal > 0 ? total / principal : 0;

  totalPrincipalEl.textContent = formatCurrency(principal);
  finalAmountEl.textContent = formatCurrency(total);
  totalGainEl.textContent = formatCurrency(gain);
  growthMultipleEl.textContent = multiple > 0 ? `成長 ${multiple.toFixed(2)} 倍` : "-";
    
  // 更新 Slider 旁的數值顯示
  lumpDisplay.textContent = `${lumpInput.value} 萬`;
  monthlyDisplay.textContent = `${monthlyInput.value} 千元`;
  rateDisplay.textContent = `${rateInput.value}%`;
  yearsDisplay.textContent = `${yearsInput.value} 年`;

  // 繪圖設定
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);

  const padding = { left: 40, right: 10, top: 20, bottom: 30 };
  const width = rect.width - padding.left - padding.right;
  const height = rect.height - padding.top - padding.bottom;

  const maxY = Math.max(...pointsTotal.map((p) => p.y)) * 1.1 || 10000;
  const maxX = years;

  function toXY(point) {
    const x = padding.left + (point.x / maxX) * width;
    const y = padding.top + height - (point.y / maxY) * height;
    return { x, y };
  }

  // 繪製座標軸
  ctx.beginPath();
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 1;
  ctx.moveTo(padding.left, padding.top);
  ctx.lineTo(padding.left, padding.top + height);
  ctx.lineTo(padding.left + width, padding.top + height);
  ctx.stroke();

  // X 軸刻度
  ctx.fillStyle = "#9ca3af";
  ctx.font = "10px sans-serif";
  const xStep = Math.max(1, Math.floor(years / 5));
  for (let i = 0; i <= years; i += xStep) {
    const { x, y } = toXY({ x: i, y: 0 });
    ctx.fillText(i, x - 3, y + 15);
  }

  // Y 軸刻度 (簡化顯示)
  for (let i = 0; i <= 4; i++) {
    const val = (maxY / 4) * i;
    const y = padding.top + height - (height / 4) * i;
    
    // 虛線網格
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + width, y);
    ctx.strokeStyle = "rgba(229, 231, 235, 0.5)";
    ctx.stroke();

    // 數值 (縮寫)
    let valText = (val / 10000).toFixed(0) + "萬";
    if (val === 0) valText = "0";
    ctx.fillText(valText, 2, y + 3);
  }

  // 繪製本金線 (虛線)
  ctx.beginPath();
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  pointsPrincipal.forEach((p, i) => {
    const { x, y } = toXY(p);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // 繪製總資產線 (實線 + 區域填充)
  ctx.beginPath();
  ctx.setLineDash([]);
  ctx.strokeStyle = "#16a34a";
  ctx.lineWidth = 3;
  
  // 建立路徑
  pointsTotal.forEach((p, i) => {
    const { x, y } = toXY(p);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // 填充顏色
  ctx.lineTo(padding.left + width, padding.top + height); // 右下角
  ctx.lineTo(padding.left, padding.top + height); // 左下角
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, padding.top, 0, padding.top + height);
  grad.addColorStop(0, "rgba(22, 163, 74, 0.2)");
  grad.addColorStop(1, "rgba(22, 163, 74, 0.0)");
  ctx.fillStyle = grad;
  ctx.fill();
}

function updateChart() {
    drawChart();
}

// 監聽事件
lumpInput.addEventListener("input", updateChart);
monthlyInput.addEventListener("input", updateChart);
rateInput.addEventListener("input", updateChart);
yearsInput.addEventListener("input", updateChart);

// 初始化繪圖
updateChart();
window.addEventListener("resize", drawChart);


// =========================================================
// 4. 165 反詐騙資訊邏輯
// =========================================================

const antiFraudList = document.getElementById("antiFraudNews");

async function fetchAntiFraudNews() {
  if (!antiFraudList) return;
  
  // 模擬載入
  await new Promise(resolve => setTimeout(resolve, 600));

  const mockNews = [
    { title: "接到電話稱「健保卡遭盜用」是詐騙，請勿提供個資。", url: "https://165.npa.gov.tw/" },
    { title: "網購「解除分期付款」必是詐騙，ATM 無此功能。", url: "https://165.npa.gov.tw/" },
    { title: "不明簡訊連結勿點擊，小心手機中毒或個資外洩。", url: "https://165.npa.gov.tw/" },
  ];

  antiFraudList.innerHTML = '';
  mockNews.forEach(news => {
    const li = document.createElement('li');
    li.style.marginBottom = "6px";
    li.innerHTML = `<a href="${news.url}" target="_blank" style="color: var(--text-main); text-decoration: none; border-bottom: 1px dashed #cbd5e1;">${news.title}</a>`;
    antiFraudList.appendChild(li);
  });
}

fetchAntiFraudNews();

// =========================================================
// 5. 隨機投資金句
// =========================================================
const quotes = [
  { author: "華倫·巴菲特 (Warren Buffett)", quote: "在別人貪婪時恐懼，在別人恐懼時貪婪。" },
  { author: "華倫·巴菲特 (Warren Buffett)", quote: "當我們買入股票時，我們假設市場明天就會關閉，五年後才會重新開放。" },
  { author: "伊隆·馬斯克 (Elon Musk)", quote: "專注於信號，而不是噪音。" },
  { author: "伊隆·馬斯克 (Elon Musk)", quote: "如果你想有創新，你需要願意失敗。" },
  { author: "菲利普·費雪 (Philip Fisher)", quote: "股票市場充滿了只知道價格，卻不知道價值的人。" },
  { author: "菲利普·費雪 (Philip Fisher)", quote: "如果你能買到一家優秀的成長型公司，最好的賣出時機就是永遠不要賣出。" },
  { author: "清流君 (YouTube 財經創作者)", quote: "財富是複利加上時間，不要因為短期的波動而打亂長期的計畫。" },
  { author: "清流君 (YouTube 財經創作者)", quote: "投資是認知的變現，你的認知高度決定你能夠賺到的錢多寡。" },
  { author: "股市隱者 (財經部落客)", quote: "投資應當是無聊的，如果你覺得刺激，那你可能是在賭博。" },
  { author: "股市隱者 (財經部落客)", quote: "選擇優秀的企業，讓時間為你工作。" },
];

const quoteEl = document.getElementById("investmentQuote");
if (quoteEl) {
    const random = quotes[Math.floor(Math.random() * quotes.length)];
    quoteEl.textContent = `"${random.quote}" — ${random.author}`;
}