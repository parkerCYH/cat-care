const zh = {
  vomit: {
    newTitle: "記一筆嘔吐",
    empty: "還沒有嘔吐紀錄",
    editTitle: "編輯嘔吐紀錄",
    type: "型態",
    choose: "請選擇",
    otherPlaceholder: "請說明型態",
    createFailed: "記錄失敗,請重試",
    sending: "送出中…",
    saveFailed: "儲存失敗",
    cancel: "取消",
    notFound: "找不到這筆嘔吐紀錄",
    backHome: "回首頁",
    deleteTitle: "刪除這筆嘔吐紀錄?",
    types: {
      hairball: "毛球",
      food: "未消化食物",
      liquid: "透明液體或泡沫",
      bile: "黃色膽汁",
      bloody: "帶血",
      other: "其他",
    },
    errors: {
      timeRequired: "請選擇時間",
      timeInFuture: "時間不能晚於現在",
      typeRequired: "請選擇型態",
      typeOtherRequired: "請填寫型態說明",
    },
  },
};

const en: typeof zh = {
  vomit: {
    newTitle: "Log vomiting",
    empty: "No vomiting records yet",
    editTitle: "Edit vomiting record",
    type: "Type",
    choose: "Choose one",
    otherPlaceholder: "Describe the type",
    createFailed: "Could not save the record. Please try again.",
    sending: "Sending…",
    saveFailed: "Could not save",
    cancel: "Cancel",
    notFound: "Vomiting record not found",
    backHome: "Back to home",
    deleteTitle: "Delete this vomiting record?",
    types: {
      hairball: "Hairball",
      food: "Undigested food",
      liquid: "Clear liquid or foam",
      bile: "Yellow bile",
      bloody: "Blood",
      other: "Other",
    },
    errors: {
      timeRequired: "Please choose a time",
      timeInFuture: "Time cannot be later than now",
      typeRequired: "Please choose a type",
      typeOtherRequired: "Please describe the type",
    },
  },
};

export type VomitError = keyof typeof zh.vomit.errors;

export const vomit = { zh, en };
