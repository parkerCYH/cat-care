const zh = {
  bowel: {
    newTitle: "記一筆排便",
    editTitle: "編輯排便紀錄",
    shape: "形狀",
    abnormal: "異常",
    markAbnormal: "標記為異常",
    isAbnormal: "是否異常",
    yes: "是",
    no: "否",
    abnormalRecord: "異常紀錄",
    normalRecord: "正常紀錄",
    noShape: "未記錄形狀",
    createFailed: "記錄失敗,請重試",
    sending: "送出中…",
    saveFailed: "儲存失敗,請重試",
    loadFailed: "載入失敗",
    cancel: "取消",
    notFound: "找不到這筆紀錄",
    backToHistory: "回排便歷史",
    deleteTitle: "刪除這筆排便紀錄？",
    errors: {
      timeRequired: "請選擇時間",
      timeInFuture: "時間不能晚於現在",
    },
    types: {
      normal: "正常",
      hard: "偏硬",
      soft: "偏軟",
      watery: "水便",
      bloody: "血便",
      mucous: "黏液便",
    },
  },
};

const en: typeof zh = {
  bowel: {
    newTitle: "Log a bowel movement",
    editTitle: "Edit bowel record",
    shape: "Shape",
    abnormal: "Abnormal",
    markAbnormal: "Mark as abnormal",
    isAbnormal: "Abnormal?",
    yes: "Yes",
    no: "No",
    abnormalRecord: "Abnormal record",
    normalRecord: "Normal record",
    noShape: "Shape not recorded",
    createFailed: "Could not save the record. Please try again.",
    sending: "Sending…",
    saveFailed: "Could not save. Please try again.",
    loadFailed: "Could not load",
    cancel: "Cancel",
    notFound: "Record not found",
    backToHistory: "Back to bowel history",
    deleteTitle: "Delete this bowel record?",
    errors: {
      timeRequired: "Please choose a time",
      timeInFuture: "Time cannot be later than now",
    },
    types: {
      normal: "Normal",
      hard: "Hard",
      soft: "Soft",
      watery: "Watery",
      bloody: "Bloody",
      mucous: "Mucus",
    },
  },
};

export type BowelError = keyof typeof zh.bowel.errors;

export const bowel = { zh, en };
