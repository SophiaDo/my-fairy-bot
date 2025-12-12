// app.js - 整合 LLM 串接、複利試算、165 資訊與 AI 代理

// =========================================================
// 暖心對話 (Chat) 功能邏輯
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
  // 使用 innerHTML 讓 Markdown 格式 (如換行 \n) 能正常顯示
  body.innerHTML = text.replace(/\n/g, '<br>');

  bubble.appendChild(name);
  bubble.appendChild(body);

  msg.appendChild(avatar);
  msg.appendChild(bubble);

  chatWindow.appendChild(msg);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}


// ----------------------------------------------------
// 【LLM 串接邏輯】 - 呼叫 Node.js 後端服務
// ----------------------------------------------------

/**
 * 💡 實際串接 LLM 的函式：透過 fetch 呼叫後端 Proxy 服務
 */
async function getFairyReplyFromLLM(rawText) {
  // 📌 確保這裡的網址與您的後端伺服器 (server.js) 埠號一致
  const BACKEND_URL = "http://localhost:3001/api/fairy-reply"; 

  const response = await fetch(BACKEND_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ rawText: rawText }),
  });

  if (!response.ok) {
    // 嘗試解析錯誤訊息
    const errorData = await response.json().catch(() => ({ error: 'Unknown server error or non-JSON response' }));
    throw new Error(`後端伺服器回應錯誤: ${errorData.error || response.statusText}`);
  }

  const data = await response.json();
  return data.reply; 
}


sendBtn.addEventListener("click", async () => {
  const raw = chatInput.value.trim();
  if (!raw) {
    alert("先輸入你想練習說的那句話喔！");
    return;
  }
  
  // 1. 顯示使用者輸入
  appendMessage({ from: "user", text: raw });
  chatInput.value = "";
  
  // 2. 禁用按鈕，並顯示處理狀態
  sendBtn.disabled = true;
  const originalText = sendBtn.textContent;
  sendBtn.textContent = "🌈 仙子正在思考暖心話語..."; 
  
  try {
    // 3. 呼叫後端 LLM 服務
    const reply = await getFairyReplyFromLLM(raw);
    
    // 4. 顯示彩虹仙子的回應
    appendMessage({ from: "fairy", text: reply });
  } catch (error) {
    console.error("LLM 呼叫失敗:", error);
    appendMessage({ from: "fairy", text: "抱歉，系統無法連線或 API 錯誤。請檢查伺服器終端機輸出。錯誤：" + error.message });
  } finally {
    // 5. 恢復按鈕狀態
    sendBtn.disabled = false;
    sendBtn.textContent = originalText;
  }
});


fillSampleBtn.addEventListener("click", () => {
  chatInput.value = "你把家裡當旅館嗎？每天都那麼晚回來，一點也不替家裡著想。";
});

clearChatBtn.addEventListener("click", () => {
  chatWindow.innerHTML = "";
});

// =========================================================
// 複利雪球模擬器 (Finance) 邏輯
// =========================================================
const lumpInput = document.getElementById("lumpSum");
const monthlyInput = document.getElementById("monthly");
const rateInput = document.getElementById("rate");
const yearsInput = document.getElementById("years");
const calcBtn = document.getElementById("calcBtn");

const totalPrincipalEl = document.getElementById("totalPrincipal");
const finalAmountEl = document.getElementById("finalAmount");
const totalGainEl = document.getElementById("totalGain");
const growthMultipleEl = document.getElementById("growthMultiple");

const canvas = document.getElementById("snowballChart");
const ctx = canvas.getContext("2d");

// 獲取顯示當前值的元素 (新增的 Slider 顯示區塊)
const lumpDisplay = document.getElementById("lumpSumDisplay");
const monthlyDisplay = document.getElementById("monthlyDisplay");
const rateDisplay = document.getElementById("rateDisplay");
const yearsDisplay = document.getElementById("yearsDisplay");


function formatCurrency(num) {
  // 用於顯示在總結區 (Summary) 的金額，顯示幣別符號
  return new Intl.NumberFormat("zh-TW", {
    style: "currency",
    currency: "TWD",
    maximumFractionDigits: 0,
  }).format(num);
}

function formatNumberForDisplay(num) {
    // 用於顯示在 Slider 旁邊的數值，不帶幣別符號
    return new Intl.NumberFormat("zh-TW", {
        maximumFractionDigits: 0,
    }).format(num);
}

function computeSeries() {
  const lump = parseFloat(lumpInput.value) || 0;
  const monthly = parseFloat(monthlyInput.value) || 0;
  const rateY = parseFloat(rateInput.value) || 0;
  const years = parseInt(yearsInput.value, 10) || 1;

  const months = years * 12;
  const r = rateY / 100 / 12;

  let principal = lump;
  let total = lump;
  const pointsPrincipal = [];
  const pointsTotal = [];

  for (let m = 0; m <= months; m++) {
    // 每 12 個月記錄一次 (方便畫圖)
    if (m % 12 === 0 || m === 0) {
        pointsPrincipal.push({ x: m / 12, y: principal });
        pointsTotal.push({ x: m / 12, y: total });
    }
    
    // 每月投入和複利計算
    if (m > 0) {
      principal += monthly;
      total = (total + monthly) * (1 + r);
    }
  }

  return { pointsPrincipal, pointsTotal, principal: principal - monthly, total, years }; // principal 扣除最後一次計算多加的 monthly
}

function drawChart() {
  const { pointsPrincipal, pointsTotal, principal, total, years } = computeSeries();

  const gain = total - principal;
  // 檢查是否為零投入，避免除以零
  const multiple = principal > 0 ? total / principal : (total > 0 ? 1 : 0);

  // 1. 更新總結區
  totalPrincipalEl.textContent = formatCurrency(principal);
  finalAmountEl.textContent = formatCurrency(total);
  totalGainEl.textContent = formatCurrency(gain);
  growthMultipleEl.textContent =
    multiple > 0 ? `資產成長約 ${multiple.toFixed(2)} 倍` : "";
    
  // 2. 更新 Slider 顯示區
  lumpDisplay.textContent = formatNumberForDisplay(parseFloat(lumpInput.value));
  monthlyDisplay.textContent = formatNumberForDisplay(parseFloat(monthlyInput.value));
  rateDisplay.textContent = parseFloat(rateInput.value).toFixed(1);
  yearsDisplay.textContent = yearsInput.value;


  // 3. 繪製 Chart
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);

  ctx.clearRect(0, 0, rect.width, rect.height);

  const padding = { left: 36, right: 8, top: 10, bottom: 24 };
  const width = rect.width - padding.left - padding.right;
  const height = rect.height - padding.top - padding.bottom;

  const maxY = Math.max(...pointsTotal.map((p) => p.y)) * 1.05 || 1;
  const maxX = pointsTotal[pointsTotal.length - 1].x;

  function toXY(point) {
    const xRatio = point.x / maxX;
    const yRatio = point.y / maxY;
    const x = padding.left + xRatio * width;
    const y = padding.top + (1 - yRatio) * height;
    return { x, y };
  }

  // 軸線
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top);
  ctx.lineTo(padding.left, padding.top + height);
  ctx.lineTo(padding.left + width, padding.top + height);
  ctx.stroke();
    
  // x 軸刻度 (年)
  ctx.fillStyle = "#9ca3af";
  ctx.font = "10px system-ui";
  const numXTicks = Math.min(years, 10); // 最多顯示 10 個刻度
  for (let i = 0; i <= numXTicks; i++) {
    const year = Math.round(maxX * i / numXTicks);
    const { x, y } = toXY({ x: year, y: 0 });
    
    if (year !== 0) {
        ctx.fillText(year, x - 4, y + 14);
    }
  }

  // y 軸刻度
  for (let i = 0; i <= 4; i++) {
    const value = (maxY * i) / 4;
    const y = padding.top + height - (height * i) / 4;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + width, y);
    ctx.strokeStyle = "rgba(148,163,184,0.25)";
    ctx.stroke();
    // 顯示 y 軸金額
    ctx.fillText(formatCurrency(value).replace("NT$", ""), 4, y + 3);
  }

  // 繪製本金虛線
  ctx.strokeStyle = "#9ca3af";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  pointsPrincipal.forEach((p, idx) => {
    const { x, y } = toXY(p);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // 繪製總資產曲線
  ctx.setLineDash([]);
  ctx.strokeStyle = "#16a34a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  pointsTotal.forEach((p, idx) => {
    const { x, y } = toXY(p);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // 填充曲線下方
  const lastPoint = toXY(pointsTotal[pointsTotal.length - 1]);
  ctx.lineTo(lastPoint.x, padding.top + height);
  ctx.lineTo(padding.left, padding.top + height);
  ctx.closePath();
  const gradient = ctx.createLinearGradient(0, padding.top, 0, padding.top + height);
  gradient.addColorStop(0, "rgba(22,163,74,0.22)");
  gradient.addColorStop(1, "rgba(22,163,74,0.02)");
  ctx.fillStyle = gradient;
  ctx.fill();
}


function updateDisplayAndChart() {
    // 更新顯示的數值並重新繪製圖表
    drawChart();
}

function setupSliderListeners() {
    // 監聽拖曳條的 'input' 事件 (即時更新)
    lumpInput.addEventListener("input", updateDisplayAndChart);
    monthlyInput.addEventListener("input", updateDisplayAndChart);
    rateInput.addEventListener("input", updateDisplayAndChart);
    yearsInput.addEventListener("input", updateDisplayAndChart);
}

// 綁定事件
setupSliderListeners();

// 預設繪製一次 (初始化)
updateDisplayAndChart();
window.addEventListener("resize", drawChart);

// =========================================================
// 165 反詐騙資訊邏輯
// =========================================================

const antiFraudList = document.getElementById("antiFraudNews"); // 確保獲取到 UL 元素

/**
 * 模擬抓取 165 反詐騙最新資訊
 */
async function fetchAntiFraudNews() {
  // 檢查元素是否存在 (確保您已修改 index.html)
  if (!antiFraudList) {
    console.error("錯誤：找不到 ID 為 antiFraudNews 的元素。");
    return; 
  }
  
  antiFraudList.innerHTML = '<li>載入最新資訊中...</li>';
  
  // 模擬最新資訊
  const mockNews = [
    { title: "ATM 解除分期付款是詐騙！沒有自動扣款功能。", url: "https://165.npa.gov.tw/" },
    { title: "投資虛擬貨幣請認明金管會合法平台，勿輕信高報酬保證。", url: "https://165.npa.gov.tw/" },
    { title: "「假檢警」要求監管帳戶都是假的，請立即掛斷電話。", url: "https://165.npa.gov.tw/" },
  ];

  // 模擬網路延遲
  await new Promise(resolve => setTimeout(resolve, 800));

  antiFraudList.innerHTML = '';
  mockNews.forEach(news => {
    const li = document.createElement('li');
    li.innerHTML = `<a href="${news.url}" target="_blank" style="color: inherit; text-decoration: none;">${news.title}</a>`;
    antiFraudList.appendChild(li);
  });
}


// =========================================================
// 隨機投資金句邏輯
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

function displayRandomQuote() {
  const quoteEl = document.getElementById("investmentQuote"); // 確保獲取到 P 元素
  if (!quoteEl) {
    console.error("錯誤：找不到 ID 為 investmentQuote 的元素。");
    return;
  }

  const randomIndex = Math.floor(Math.random() * quotes.length);
  const selectedQuote = quotes[randomIndex];

  quoteEl.innerHTML = `"${selectedQuote.quote}" — ${selectedQuote.author}`;
}

// =========================================================
// AI 代理設計模式：美食搜尋 (Two-Stage CoT) 邏輯
// =========================================================

const foodPromptInput = document.getElementById("foodPrompt");
const runFoodAgentBtn = document.getElementById("runFoodAgent");
const agentStatusEl = document.getElementById("agentStatus");
const stageOneOutputEl = document.getElementById("stageOneOutput");
const stageTwoOutputEl = document.getElementById("stageTwoOutput");

// 模擬 LLM 的延遲和輸出的資料庫
const MOCK_FOOD_DB = {
    "暖胃": [
        { name: "麻油雞", reason: "湯頭濃郁，薑片煸香後與米酒、雞肉一起燉煮，能快速提升體溫，是台灣冬日滋補聖品。", restaurant: "阿圖麻油雞", rating: 4.1, address: "台北市中山區林森北路XXX號" },
        { name: "薑母鴨", reason: "使用老薑和麻油爆炒，搭配中藥材慢燉，湯汁醇厚暖身，適合夜晚聚餐。", restaurant: "霸味薑母鴨 (信義店)", rating: 4.2, address: "台北市信義區忠孝東路五段XXX號" },
        { name: "酸菜白肉鍋", reason: "天然發酵的酸白菜湯底酸爽開胃，搭配五花肉片，酸中帶暖，解膩又溫和。", restaurant: "長白小館", rating: 4.5, address: "台北市大安區光復南路XXX號" },
        { name: "紅燒牛肉麵", reason: "牛肉湯醇厚香濃，麵條吸飽湯汁，大塊軟爛的牛肉補充能量，一碗下肚全身暖呼呼。", restaurant: "林東芳牛肉麵", rating: 4.1, address: "台北市中山區八德路二段XXX號" },
        { name: "藥燉排骨", reason: "十多種藥材慢火熬煮排骨，湯汁甜而不膩，溫補滋養，是夜市常見的暖身美食。", restaurant: "饒河街藥燉排骨", rating: 4.0, address: "台北市松山區饒河街XXX號" }
    ],
    "清爽": [
        { name: "涼麵", reason: "麻醬香濃，搭配冰涼的麵條和清脆的小黃瓜絲，口感清爽，夏天吃最合適。", restaurant: "佳味涼麵", rating: 4.0, address: "台北市松山區延吉街XXX號" },
        { name: "越式生春捲", reason: "使用米紙包裹蝦仁、米線和大量生菜，低脂低熱量，搭配酸甜魚露，清爽無負擔。", restaurant: "誠記越南麵食館", rating: 4.3, address: "台北市大安區永康街XXX號" }
    ]
};

// 模擬第一階段：生成五種美食建議
async function generateFoodSuggestions(prompt) {
    agentStatusEl.textContent = "狀態：[階段一] 正在根據提示詞思考五種好吃的料理...";
    stageOneOutputEl.textContent = `使用者提示：${prompt}\n\nAI 思考中...`;
    
    await new Promise(resolve => setTimeout(resolve, 1500)); // 模擬 LLM 延遲
    
    // 根據 prompt 簡單判斷關鍵字來決定推薦類別
    const keyword = prompt.includes("暖胃") ? "暖胃" : prompt.includes("清爽") ? "清爽" : "暖胃";
    const suggestions = MOCK_FOOD_DB[keyword] || MOCK_FOOD_DB["暖胃"];
    
    let output = `使用者提示：「${prompt}」\n\nAI 建議 (五種料理)：\n`;
    let options = [];
    
    suggestions.slice(0, 5).forEach((item, index) => {
        output += `${index + 1}. ${item.name} - ${item.reason}\n`;
        options.push({ id: index + 1, name: item.name, reason: item.reason, data: item });
    });
    
    // 模擬選擇環節：讓使用者選出最想吃的一種 (這裡我們直接選第一個)
    const luckyReasons = options[0]; 

    output += `\n--- 階段一完成，AI 已選擇最優選項：${luckyReasons.name} ---`;
    
    stageOneOutputEl.textContent = output;
    agentStatusEl.textContent = "狀態：[階段一完成] 已選定美食，準備搜尋餐廳...";
    
    return luckyReasons; // 返回選定的美食資料供下一階段使用
}

// 模擬第二階段：根據選擇，搜尋餐廳並生成貼文
async function generateFinalPost(selected) {
    agentStatusEl.textContent = `狀態：[階段二] 正在搜尋並生成貼文 (目標：${selected.name})...`;
    stageTwoOutputEl.textContent = '搜尋中...';
    
    await new Promise(resolve => setTimeout(resolve, 2000)); // 模擬搜尋延遲
    
    const restaurant = selected.data.restaurant || "台北市精選美食店 (模擬)";
    const rating = selected.data.rating || 4.3;
    const address = selected.data.address || "台北市大安區模擬地址";
    
    // 這是最終要產生的貼文格式
    const post = `
[🎉 今日美食探險 🎉]
\n
😋 肚子餓了嗎？彩虹仙子為您選定了「${selected.name}」！
\n
✨ **推薦理由：** ${selected.reason}
\n
📍 **台北市精選餐廳：** ${restaurant}
⭐️ **評論：** ${rating} 顆星以上
🗺️ **地址：** ${address}
\n
---
💡 **美食貼文小提醒：**
這家店評論優良，能完美滿足您對 ${selected.name} 的期待！快去嚐嚐吧！
    `;
    
    stageTwoOutputEl.textContent = post;
    agentStatusEl.textContent = "狀態：[任務完成] 貼文已生成。";
}

// 主執行器
runFoodAgentBtn.addEventListener("click", async () => {
    const prompt = foodPromptInput.value.trim() || "我想在台北市吃點暖胃的東西";
    
    runFoodAgentBtn.disabled = true;
    stageOneOutputEl.textContent = '啟動中...';
    stageTwoOutputEl.textContent = '-';

    try {
        // 階段一：思考並生成建議，並選出最想吃的 (CoT)
        const selectedFood = await generateFoodSuggestions(prompt);

        // 階段二：根據選定的食物，生成最終貼文
        await generateFinalPost(selectedFood);

    } catch (error) {
        stageTwoOutputEl.textContent = `代理執行失敗：${error.message}`;
        agentStatusEl.textContent = "狀態：[任務失敗] 請檢查輸入或伺服器連線。";
    } finally {
        runFoodAgentBtn.disabled = false;
    }
});


// =========================================================
// 腳本起始呼叫 (確保 UI 內容載入)
// =========================================================

// 1. 載入 165 反詐騙資訊
fetchAntiFraudNews();

// 2. 載入隨機投資金句
displayRandomQuote();