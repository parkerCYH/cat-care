const zh = {
  landing: {
    tagline: "幾個人一起照顧貓，紀錄放在同一個地方",
    problem: "上次排便是什麼時候、體重怎麼變、什麼時候打過點滴、上次驗血結果是什麼。cat-care 讓每位照護者看到同一份歷史，回診前也翻得到。",
    tryDemo: "先試用看看",
    signIn: "使用 Google 登入",
    aiNote: "AI 功能還在測試：驗血單拍照辨識、健康建議、聊天。",
    screenshots: "畫面範例（示範資料）",
    shots: {
      home: { title: "五種紀錄", body: "排便、體重、點滴、嘔吐、驗血。可以養好幾隻貓，用 Email 邀請其他已註冊的照護者。" },
      chart: { title: "看得到變化", body: "歷史可以用列表、月曆或圖表看，圖表涵蓋 1 個月、3 個月或 1 年。" },
      bloodwork: { title: "驗血紀錄", body: "手動填寫每次的數值，之後隨時翻得到。" },
    },
  },
};

const en: typeof zh = {
  landing: {
    tagline: "Care for your cat together, with every record in one place",
    problem: "When was the last bowel movement, how has the weight moved, when were fluids given, what did the last blood test say? cat-care gives every caregiver the same history to look back on before a vet visit.",
    tryDemo: "Try the demo",
    signIn: "Sign in with Google",
    aiNote: "AI features are still in testing: bloodwork photo recognition, health advice and chat.",
    screenshots: "Screenshots (sample data)",
    shots: {
      home: { title: "Five kinds of records", body: "Bowel movements, weight, fluid injections, vomiting and bloodwork. Keep several cats and invite other registered caregivers by email." },
      chart: { title: "See the trend", body: "Browse history as a list, a calendar or a chart covering 1 month, 3 months or 1 year." },
      bloodwork: { title: "Bloodwork records", body: "Enter the values from each test by hand and look them up any time later." },
    },
  },
};

export const landing = { zh, en };
