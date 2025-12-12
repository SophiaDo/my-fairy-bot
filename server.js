// server.js - 簡潔思考版 (保留雙階段，但 Stage 1 強制精簡)
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const port = 3001;

// ---------------------------------------------------------
// 1. 初始化 AI (含自動降級機制)
// ---------------------------------------------------------
const apiKey = process.env.GEMINI_API_KEY;
let genAI = null;

if (!apiKey) {
    console.error("❌ 錯誤：找不到 GEMINI_API_KEY。請檢查 .env 檔案。");
} else {
    genAI = new GoogleGenerativeAI(apiKey);
}

// 核心函式：通用生成 (優先嘗試 2.5，失敗自動切換 1.5)
async function generateWithFallback(prompt) {
    if (!genAI) throw new Error("API Key 未設定");

    // 模型優先順序清單
    const models = ["gemini-2.5-flash", "gemini-1.5-flash"];
    
    for (const modelName of models) {
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent(prompt);
            return result.response.text();
        } catch (error) {
            console.warn(`⚠️ 模型 ${modelName} 呼叫失敗，嘗試下一個...`);
            // 如果是最後一個模型也失敗，才拋出錯誤
            if (modelName === models[models.length - 1]) throw error;
        }
    }
}

app.use(cors());
app.use(express.json());

// 👉 新增這行：告訴 Express 你的前端檔案放在 public 資料夾12/12新增
app.use(express.static('public'));

// ---------------------------------------------------------
// 2. 路由：暖心對話 (Satir Chat)
// ---------------------------------------------------------
app.post('/api/fairy-reply', async (req, res) => {
    try {
        const { rawText } = req.body;
        console.log(`[Chat] User: ${rawText}`);

        const prompt = `
        你是一位薩提爾溝通教練「彩虹仙子」。
        使用者說：「${rawText}」
        任務：請將這句話轉化為溫暖的「我訊息」(格式：我感到...因為我期待...)。
        請直接給出回應範例，語氣要親切。
        `;
        
        const reply = await generateWithFallback(prompt);
        res.json({ reply: reply }); 

    } catch (error) {
        console.error("[Chat] Error:", error.message);
        res.status(500).json({ error: "AI 服務暫時無法使用。" });
    }
});

// ---------------------------------------------------------
// 3. 路由：CoT 美食代理 (關鍵修改：限制 Stage 1 字數)
// ---------------------------------------------------------

// 🟢 Stage 1 Prompt：強制簡短摘要 (限制 100 字)
const STAGE1_PROMPT = (input) => `
任務：Chain of Thought 美食搜尋規劃。
使用者需求：${input}

請「極度簡潔」地列出思考重點 (總字數嚴格限制在 100 字以內，使用條列式)：
1. 🎯 意圖：(一句話)
2. 🍽️ 候選：(僅列出店名或菜色)
3. 💡 決策：(最終選擇)
`;

// 🟢 Stage 2 Prompt：根據摘要生成豐富貼文
const STAGE2_PROMPT = (plan) => `
這是你的思考規劃摘要：
---
${plan}
---
請根據上述規劃，生成一篇「簡單、豐富且吸引人」的 Line 美食推薦貼文。
要求：
1. 使用繁體中文，語氣活潑親切，你是一位愛吃美食的「彩虹仙子」
2. 善用 Emoji 符號。
3. 針對決策的餐廳/食物進行推薦。
`;

app.post('/api/cot-agent', async (req, res) => {
    try {
        const { prompt } = req.body;
        console.log(`[Agent] Task: ${prompt}`);

        // --- Stage 1: 快速思考 (簡短) ---
        console.log("...Stage 1 (Thinking Briefly)");
        const out1 = await generateWithFallback(STAGE1_PROMPT(prompt));

        // --- Stage 2: 生成貼文 (豐富) ---
        console.log("...Stage 2 (Generating Post)");
        const out2 = await generateWithFallback(STAGE2_PROMPT(out1));

        console.log("[Agent] Done.");
        
        res.json({ 
            stageOneOutput: out1,  // 前端會顯示這個簡短摘要
            stageTwoOutput: out2   // 前端會顯示這個完整貼文
        });

    } catch (error) {
        console.error("[Agent] Error:", error.message);
        res.status(500).json({ error: "AI 代理執行失敗。" });
    }
});

// ---------------------------------------------------------
// 4. 啟動伺服器
// ---------------------------------------------------------
app.listen(port, () => {
    console.log(`🚀 Server running on http://localhost:${port}`);
});