function panel(position: string) {
  const element = document.createElement('div');
  element.style.cssText = `position:fixed;${position};z-index:9999;pointer-events:none;font:600 11px/1.5 sans-serif;color:#fff;padding:2px 8px;border-radius:6px`;
  document.body.append(element);
  return element;
}

export function showBadge(text: string) {
  const badge = panel('top:4px;right:4px');
  badge.style.background = '#7c3aed';
  badge.textContent = text;
}

let missingList: HTMLElement | undefined;

export function showMissing(request: string) {
  if (!missingList) {
    missingList = panel('left:8px;right:8px;top:28px');
    missingList.style.background = '#b91c1c';
    missingList.setAttribute('role', 'alert');
  }
  const line = document.createElement('div');
  line.textContent = `沒有假資料: ${request}`;
  missingList.append(line);
}
