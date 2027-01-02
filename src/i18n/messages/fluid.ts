const zh = {
  fluid: {
    newTitle: "記一筆點滴",
    empty: "還沒有點滴紀錄",
    site: "部位",
    volume: "cc 數量",
    fluidType: "輸液種類",
    choose: "請選擇",
    siteOtherPlaceholder: "請說明部位",
    fluidOtherPlaceholder: "請說明輸液種類",
    createFailed: "記錄失敗,請重試",
    sending: "送出中…",
    notFound: "找不到這筆點滴紀錄",
    backToHistory: "回點滴歷史",
    deleteTitle: "刪除這筆點滴紀錄?",
    editTitle: "編輯點滴紀錄",
    saveError: "儲存失敗",
    cancel: "取消",
    chipHint: "晶片通常植入於後頸，若貓咪已登記晶片，建議選擇左側或右側點滴",
    sites: { left: "左側", right: "右側", nape: "後頸", other: "其他" },
    fluidTypes: {
      normalSaline: "生理食鹽水",
      lactatedRingers: "乳酸林格氏液",
      other: "其他",
    },
    errors: {
      timeRequired: "請選擇時間",
      timeInFuture: "時間不能晚於現在",
      siteRequired: "請選擇部位",
      volumeRequired: "請輸入 cc 數量",
      volumeInteger: "cc 數量需為整數",
      volumePositive: "cc 數量需大於 0",
      fluidRequired: "請選擇輸液種類",
      siteOtherRequired: "請填寫部位說明",
      fluidOtherRequired: "請填寫輸液種類說明",
    },
  },
};

const en: typeof zh = {
  fluid: {
    newTitle: "Log fluids",
    empty: "No fluid records yet",
    site: "Site",
    volume: "Volume (cc)",
    fluidType: "Fluid type",
    choose: "Choose",
    siteOtherPlaceholder: "Describe the site",
    fluidOtherPlaceholder: "Describe the fluid type",
    createFailed: "Could not log it. Please try again",
    sending: "Sending…",
    notFound: "Fluid record not found",
    backToHistory: "Back to fluid history",
    deleteTitle: "Delete this fluid record?",
    editTitle: "Edit fluid record",
    saveError: "Could not save",
    cancel: "Cancel",
    chipHint:
      "Microchips are usually implanted at the nape. If your cat has one, give fluids on the left or right side",
    sites: { left: "Left", right: "Right", nape: "Nape", other: "Other" },
    fluidTypes: {
      normalSaline: "Normal saline",
      lactatedRingers: "Lactated Ringer's",
      other: "Other",
    },
    errors: {
      timeRequired: "Please choose a time",
      timeInFuture: "Time cannot be later than now",
      siteRequired: "Please choose a site",
      volumeRequired: "Please enter the volume in cc",
      volumeInteger: "Volume must be a whole number",
      volumePositive: "Volume must be greater than 0",
      fluidRequired: "Please choose a fluid type",
      siteOtherRequired: "Please describe the site",
      fluidOtherRequired: "Please describe the fluid type",
    },
  },
};

export type FluidError = keyof typeof zh.fluid.errors;

export const fluid = { zh, en };
