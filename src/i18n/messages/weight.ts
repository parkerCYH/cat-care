const zh = {
  weight: {
    newTitle: "記一筆體重",
    weightKg: "體重 (kg)",
    weightKilograms: "體重(公斤)",
    weight: "體重",
    method: "量測方式",
    measuredAt: "量測時間",
    notFound: "找不到這筆體重紀錄",
    backToHistory: "回體重歷史",
    deleteTitle: "刪除這筆體重紀錄?",
    createFailed: "記錄失敗,請重試",
    sending: "送出中…",
    methodShort: {
      catScale: "貓用體重計",
      holdAndSubtract: "抱貓後扣重",
      other: "其他",
    },
    methodLong: {
      catScale: "貓用體重計",
      holdAndSubtract: "抱著量再扣除自己體重",
      other: "其他",
    },
    errors: {
      timeRequired: "請選擇時間",
      timeInFuture: "時間不能晚於現在",
      measuredAtRequired: "請選擇量測時間",
      weightRequired: "請輸入體重",
      weightPositive: "體重需大於 0",
      weightDecimals: "體重最多兩位小數",
    },
  },
};

const en: typeof zh = {
  weight: {
    newTitle: "Log weight",
    weightKg: "Weight (kg)",
    weightKilograms: "Weight (kg)",
    weight: "Weight",
    method: "Method",
    measuredAt: "Measured at",
    notFound: "Weight record not found",
    backToHistory: "Back to weight history",
    deleteTitle: "Delete this weight record?",
    createFailed: "Could not save the record. Please try again.",
    sending: "Sending…",
    methodShort: {
      catScale: "Cat scale",
      holdAndSubtract: "Held, then subtracted",
      other: "Other",
    },
    methodLong: {
      catScale: "Cat scale",
      holdAndSubtract: "Held, minus my own weight",
      other: "Other",
    },
    errors: {
      timeRequired: "Please choose a time",
      timeInFuture: "Time cannot be later than now",
      measuredAtRequired: "Please choose when it was measured",
      weightRequired: "Please enter the weight",
      weightPositive: "Weight must be greater than 0",
      weightDecimals: "Weight can have at most two decimal places",
    },
  },
};

export type WeightError = keyof typeof zh.weight.errors;

export const weight = { zh, en };
