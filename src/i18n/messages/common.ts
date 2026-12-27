const zh = {
  common: {
    loading: "載入中…",
    time: "時間",
    notes: "備註",
    unspecified: "未指定",
    notProvided: "未提供",
    save: "儲存",
    saving: "儲存中…",
    saveFailed: "儲存失敗,請再試一次",
    edit: "編輯",
    delete: "刪除",
    deleteFailed: "刪除失敗",
    irreversible: "刪除後無法復原。",
    discardTitle: "放棄這筆紀錄?",
    discardDescription: "返回將不會儲存目前輸入的內容。",
    leave: "離開",
    keepEditing: "繼續填寫",
    today: "今天",
    yesterday: "昨天",
  },
  guestLoad: { failed: "示範版載入失敗，請重新整理。", reload: "重新整理" },
};

const en: typeof zh = {
  common: {
    loading: "Loading…",
    time: "Time",
    notes: "Notes",
    unspecified: "Not specified",
    notProvided: "Not provided",
    save: "Save",
    saving: "Saving…",
    saveFailed: "Could not save. Please try again.",
    edit: "Edit",
    delete: "Delete",
    deleteFailed: "Could not delete",
    irreversible: "This cannot be undone.",
    discardTitle: "Discard this record?",
    discardDescription: "Going back will not save what you entered.",
    leave: "Leave",
    keepEditing: "Keep editing",
    today: "Today",
    yesterday: "Yesterday",
  },
  guestLoad: { failed: "The demo failed to load. Please reload.", reload: "Reload" },
};

export const common = { zh, en };
