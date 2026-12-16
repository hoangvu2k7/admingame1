import { vehicles, defaultStyle, MAX_UPGRADE_LEVEL } from './catalog.js';
import { giftGroups, giftResources, giftItems, rewardKey, validRewards, describeReward, MAX_USES, MAX_REWARDS } from './gifts.js';
import { lobbyVehicleArt } from './lobby-art.js';
import { characterSVG } from './driver-art.js';

const $ = id => document.getElementById(id);
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const apiOrigin = local ? location.origin : 'https://game1-sc1g.onrender.com';
if (window.top !== window.self) throw new Error('Hãy mở trang quản trị trong tab riêng.');
if (local) for (const link of document.querySelectorAll('.brand, .play-link')) link.href = '/';
// Pages projects share one browser origin. Keep this tab's session in memory only.
let sessionToken = '';
const choices = new Map(), displayed = new Map();
const amountInputs = new Map();
let group = giftGroups[0], lastRow, toastTimer, loadingHistory = false;
const statuses = { active: 'Còn lượt', revoked: 'Đã thu hồi', exhausted: 'Hết lượt', expired: 'Hết hạn' };
const date = timestamp => new Date(timestamp).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
const deadline = entry => entry.expiresAt ? 'Hạn dùng ' + date(entry.expiresAt) : 'Không hết hạn';
const sticker = id => `<svg aria-hidden="true"><use href="./icons/menu.svg#${id}"/></svg>`;
const button = (label, style, action) => {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = style;
  el.textContent = label;
  el.addEventListener('click', action);
  return el;
};

function toast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 3200);
}

async function api(route, data) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 95000);
  const headers = {};
  if (data) headers['Content-Type'] = 'application/json';
  if (sessionToken) headers.Authorization = 'Bearer ' + sessionToken;
  try {
    const response = await fetch(apiOrigin + '/api/admin/' + route, {
      method: data ? 'POST' : 'GET', cache: 'no-store', signal: controller.signal,
      credentials: local ? 'same-origin' : 'omit', redirect: 'error', headers,
      body: data ? JSON.stringify(data) : undefined,
    });
    const result = await response.json();
    if (response.status === 401 && route !== 'login') signInScreen($('adminApp').hidden ? '' : result.error);
    if (!response.ok) throw new Error(result.error, { cause: response.status });
    return result;
  } catch (error) {
    if (error.cause) throw error;
    throw new Error('Chưa kết nối được máy chủ quà tặng. Hãy chờ một phút rồi thử lại.');
  } finally { clearTimeout(timer); }
}

function signInScreen(message = '') {
  sessionToken = '';
  $('toast').textContent = '';
  $('adminApp').hidden = $('logoutBtn').hidden = $('loading').hidden = true;
  $('loginCard').hidden = false;
  $('loginError').textContent = message;
  $('localHint').hidden = !local;
  if (!$('garageArt').childElementCount) $('garageArt').append(lobbyVehicleArt('jeep', defaultStyle('jeep'), {}, 720));
  $('codeList').replaceChildren();
  $('success').close();
  $('confirmRevoke').close();
  $('createdCode').textContent = '';
  $('revokeDetail').textContent = $('codeSummary').textContent = '';
  $('password').focus();
}
function dashboard({ temporary }) {
  $('storageWarning').hidden = !temporary;
  $('loginCard').hidden = $('loading').hidden = true;
  $('logoutBtn').hidden = $('adminApp').hidden = false;
  $('password').value = '';
  tab(false);
  renderItems();
  updateSelection();
}
$('loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  $('loginBtn').disabled = true;
  $('loginBtn').textContent = 'Đang đăng nhập…';
  $('loginError').textContent = '';
  const slow = setTimeout(() => {
    $('serverStatus').textContent = 'Render có thể mất hơn một phút để khởi động. Bạn cứ giữ trang này mở.';
    $('serverStatus').hidden = false;
  }, 3500);
  try {
    const data = await api('login', { password: $('password').value });
    if (!local) {
      if (!data.token) throw new Error('Máy chủ chưa hỗ trợ đăng nhập từ trang quản trị này.');
      sessionToken = data.token;
    }
    dashboard(data);
  }
  catch (error) { $('loginError').textContent = error.message; $('password').select(); }
  finally {
    clearTimeout(slow);
    $('serverStatus').hidden = true;
    $('loginBtn').textContent = 'Đăng nhập';
    $('loginBtn').disabled = false;
  }
});
$('logoutBtn').addEventListener('click', async () => {
  $('logoutBtn').disabled = true;
  try { await api('logout', {}); clearSelection(true); signInScreen(); }
  catch (error) {
    if (local) $('adminNotice').textContent = error.message;
    else { clearSelection(true); signInScreen('Đã thoát khỏi tab này. Máy chủ chưa xác nhận đăng xuất.'); }
  } finally { $('logoutBtn').disabled = false; }
});

function tab(history) {
  $('toast').textContent = '';
  $('creator').hidden = history;
  $('history').hidden = !history;
  $('newTab').setAttribute('aria-pressed', !history);
  $('historyTab').setAttribute('aria-pressed', history);
  $('adminNotice').textContent = '';
  if (history) loadHistory();
}
$('newTab').onclick = () => tab(false);
$('historyTab').onclick = () => tab(true);
$('maxUses').max = MAX_USES;
for (const resource of giftResources) {
  const label = document.createElement('label');
  label.innerHTML = `<span>${sticker(resource.icon)} ${resource.label}</span><input type="number" min="0" max="${resource.max}" step="1" inputmode="numeric" id="${resource.kind}" placeholder="0">`;
  const field = label.querySelector('input');
  amountInputs.set(resource.kind, field);
  field.oninput = updateSelection;
  $(['tickets', 'score'].includes(resource.kind) ? 'eventInputs' : 'walletInputs').append(label);
}
for (const vehicle of vehicles) $('targetCar').add(new Option(vehicle.name, vehicle.id));
for (const entry of giftGroups) {
  const control = button(entry.label, 'category', () => {
    group = entry;
    $('search').value = '';
    renderItems();
  });
  control.dataset.kind = entry.kind;
  $('groups').append(control);
}
$('targetCar').onchange = renderItems;
$('includeCar').onclick = () => toggle({ kind: 'vehicle', id: $('targetCar').value });
$('search').oninput = filter;
$('search').onkeydown = event => { if (event.key === 'Enter') event.preventDefault(); };
const searchable = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
function filter() {
  const query = searchable($('search').value.trim());
  let visible = 0;
  for (const element of $('items').children) {
    element.hidden = !element.dataset.name.includes(query);
    if (!element.hidden) visible++;
  }
  $('items').classList.toggle('empty', !visible);
  $('items').scrollTop = 0;
  updateGroupButton();
}
function visibleRewards() {
  return [...$('items').children].filter(el => !el.hidden).map(el => displayed.get(el.dataset.key));
}
function atTarget(r) {
  const current = choices.get(rewardKey(r));
  return current && (r.kind !== 'upgrade' || current.level === MAX_UPGRADE_LEVEL);
}
function updateGroupButton() {
  const items = visibleRewards();
  const verb = items.every(atTarget) ? 'Bỏ chọn' : group.kind === 'upgrade' ? `Cấp ${MAX_UPGRADE_LEVEL} cho` : 'Chọn';
  $('chooseGroup').textContent = `${verb} cả ${items.length}`;
  $('chooseGroup').hidden = items.length === 0;
}
$('chooseGroup').onclick = () => {
  const items = visibleRewards();
  const remove = items.every(atTarget);
  for (const r of items) {
    if (remove) choices.delete(rewardKey(r));
    else choices.set(rewardKey(r), r.kind === 'upgrade' ? { ...r, level: MAX_UPGRADE_LEVEL } : r);
  }
  updateSelection();
};
function toggle(reward) {
  const key = rewardKey(reward);
  if (choices.has(key)) choices.delete(key);
  else choices.set(key, reward);
  updateSelection();
}
function renderItems() {
  $('search').placeholder = group.kind === 'vehicle' ? 'Tìm tên, số xe hoặc km/h…' : 'Tìm theo tên…';
  const vehicle = $('targetCar').value;
  for (const b of $('groups').children) b.setAttribute('aria-pressed', b.dataset.kind === group.kind);
  $('carOptions').hidden = $('carHelp').hidden = !group.perCar;
  $('carHelp').textContent = group.kind === 'upgrade'
    ? 'Chọn cấp muốn tặng. Xe có cấp cao hơn sẽ giữ nguyên.'
    : 'Vật phẩm được lưu riêng cho xe này. Nếu xe đang khóa, người chơi cần mở xe để dùng.';
  $('items').replaceChildren();
  displayed.clear();
  for (const item of giftItems(group, vehicle)) {
    const reward = { kind: group.kind, id: item.id, ...(group.perCar && { vehicle }) };
    const key = rewardKey(reward);
    displayed.set(key, reward);
    let el;
    if (group.kind === 'upgrade') {
      el = document.createElement('label');
      el.className = 'upgrade';
      el.textContent = item.name;
      const select = document.createElement('select');
      select.add(new Option('Chưa chọn', ''));
      for (let level = 1; level <= MAX_UPGRADE_LEVEL; level++) select.add(new Option('Cấp ' + level, level));
      select.onchange = () => {
        if (select.value) choices.set(key, { ...reward, level: Number(select.value) });
        else choices.delete(key);
        updateSelection();
      };
      el.append(select);
    } else {
      el = button('', 'pick ' + group.kind, () => toggle(reward));
      if (group.kind === 'vehicle') el.append(lobbyVehicleArt(item.id, defaultStyle(item.id), {}, 240));
      if (group.kind === 'character') el.innerHTML = characterSVG(item);
      if (group.kind === 'color') {
        const swatch = document.createElement('i');
        swatch.style.backgroundColor = item.color;
        el.append(swatch);
      }
      if (item.slot) {
        const slot = document.createElement('small');
        slot.textContent = item.slot;
        el.append(slot);
      }
      const name = document.createElement('span');
      name.textContent = item.name;
      el.append(name);
    }
    el.dataset.key = key;
    const performance = item.stock || item.performance;
    const speed = performance ? performance.topKmh + ' km/h' : '';
    if (speed) {
      const marker = document.createElement('small');
      marker.className = 'stock-speed';
      marker.textContent = speed;
      el.append(marker);
    }
    el.dataset.name = searchable([item.name, item.slot, item.spec, item.number, speed].join(' '));
    $('items').append(el);
  }
  filter();
  markSelection();
}
function markSelection() {
  updateGroupButton();
  for (const el of $('items').children) {
    const selected = choices.get(el.dataset.key);
    if (el.tagName === 'LABEL') el.querySelector('select').value = selected?.level || '';
    else el.setAttribute('aria-pressed', Boolean(selected));
  }
  const vehicle = $('targetCar').value;
  const includes = choices.has(rewardKey({ kind: 'vehicle', id: vehicle }));
  $('includeCar').hidden = !vehicles.find(item => item.id === vehicle).price;
  $('includeCar').textContent = includes ? '✓ Đã kèm xe' : '+ Tặng kèm xe';
  $('includeCar').setAttribute('aria-pressed', includes);
}
function selectedRewards() {
  const list = [];
  for (const [kind, input] of amountInputs) if (input.valueAsNumber > 0) list.push({ kind, amount: input.valueAsNumber });
  return [...list, ...choices.values()];
}
function updateSelection() {
  const rewards = selectedRewards();
  $('count').textContent = rewards.length;
  $('emptySelection').hidden = Boolean(rewards.length);
  $('resetBtn').disabled = !rewards.length;
  $('createBtn').disabled = !rewards.length || rewards.length > MAX_REWARDS;
  $('createError').textContent = rewards.length > MAX_REWARDS ? `Chọn tối đa ${MAX_REWARDS} phần thưởng mỗi mã.` : '';
  $('selection').replaceChildren();
  for (const r of rewards) {
    const li = document.createElement('li');
    const label = describeReward(r);
    const remove = button('×', 'remove', () => {
      if (amountInputs.has(r.kind)) amountInputs.get(r.kind).value = '';
      else choices.delete(rewardKey(r));
      updateSelection();
    });
    remove.setAttribute('aria-label', 'Bỏ ' + label);
    li.append(label, remove);
    $('selection').append(li);
  }
  markSelection();
}
function clearSelection(all = false) {
  if (all) $('creator').reset();
  choices.clear();
  for (const field of amountInputs.values()) field.value = '';
  updateSelection();
}
$('resetBtn').onclick = () => clearSelection();
$('creator').addEventListener('submit', async event => {
  event.preventDefault();
  const rewards = selectedRewards(), maxUses = $('maxUses').valueAsNumber;
  const expiresAt = $('expiresAt').value ? new Date($('expiresAt').value).getTime() : null;
  if (!validRewards(rewards)) { $('createError').textContent = 'Kiểm tra lại các phần thưởng đã chọn.'; return; }
  if (expiresAt !== null && !(expiresAt > Date.now())) { $('createError').textContent = 'Hạn dùng phải ở tương lai.'; return; }
  if ($('creator').inert) return;
  $('creator').inert = true;
  $('createBtn').textContent = 'Đang tạo mã…';
  try {
    const created = await api('codes', { rewards, maxUses, expiresAt });
    $('createdCode').textContent = created.code;
    $('codeInfo').textContent = `${maxUses} lượt nhận · ${deadline(created)}`;
    $('codeSummary').textContent = rewards.map(describeReward).join(', ');
    $('copyBtn').textContent = 'Sao chép mã';
    $('success').showModal();
    clearSelection(true);
    renderItems();
  } catch (error) { $('createError').textContent = error.message + (error.cause ? '' : ' Kiểm tra mục Mã đã tạo trước khi thử lại.'); }
  finally { $('creator').inert = false; $('createBtn').textContent = 'Tạo mã quà tặng'; }
});
$('doneBtn').onclick = () => $('success').close();
$('copyBtn').onclick = () => copyCode($('createdCode'), $('copyBtn'));
async function copyCode(el, control) {
  try {
    await navigator.clipboard.writeText(el.textContent);
    control.textContent = 'Đã sao chép ✓';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selected = getSelection();
    selected.removeAllRanges();
    selected.addRange(range);
    control.textContent = document.execCommand('copy') ? 'Đã sao chép ✓' : 'Đã chọn mã · Hãy sao chép';
  }
}
function codeRow(entry) {
  const row = document.createElement('article');
  row.className = 'code-row';
  const info = document.createElement('div');
  const code = document.createElement('code');
  code.textContent = entry.code;
  const status = document.createElement('span');
  status.className = 'state ' + entry.status;
  status.textContent = statuses[entry.status];
  const summary = document.createElement('p');
  summary.textContent = entry.rewards.map(describeReward).join(', ');
  const time = document.createElement('small');
  time.textContent = `${entry.used}/${entry.maxUses} lượt nhận · ${deadline(entry)} · Tạo lúc ${date(entry.createdAt)}`;
  info.append(code, status, summary, time);
  const actions = document.createElement('div');
  actions.className = 'row';
  if (entry.status === 'active') {
    const copy = button('Sao chép', 'quiet', () => copyCode(code, copy));
    actions.append(copy, button('Thu hồi', 'danger', () => {
      $('revokeDetail').textContent = entry.code;
      $('confirmRevoke').returnValue = '';
      $('confirmRevoke').showModal();
    }));
  }
  row.append(info, actions);
  return row;
}
$('confirmRevoke').onclose = async () => {
  if ($('confirmRevoke').returnValue !== 'revoke') return;
  try {
    await api('revoke', { code: $('revokeDetail').textContent });
    toast('Đã thu hồi mã.');
    await loadHistory();
  } catch (error) { $('adminNotice').textContent = error.message; }
};
async function loadHistory(more = false) {
  if (loadingHistory) return;
  loadingHistory = true;
  $('refreshBtn').disabled = $('moreBtn').disabled = true;
  $('adminNotice').textContent = '';
  try {
    const result = await api(more ? 'codes?before=' + lastRow : 'codes');
    if (!more) $('codeList').replaceChildren();
    if (!result.codes.length && !more) $('codeList').textContent = 'Chưa có mã quà tặng. Mở mục Tạo mã để bắt đầu.';
    for (const entry of result.codes) $('codeList').append(codeRow(entry));
    lastRow = result.codes.at(-1)?.id;
    $('moreBtn').hidden = !result.more;
  } catch (error) { $('adminNotice').textContent = error.message; }
  finally { loadingHistory = false; $('refreshBtn').disabled = $('moreBtn').disabled = false; }
}
$('refreshBtn').onclick = () => loadHistory();
$('moreBtn').onclick = () => loadHistory(true);
// Warm up Render without delaying the login form or sending credentials.
async function start() {
  if (!local) signInScreen();
  try {
    const data = await api('session');
    if (local) data.signedIn ? dashboard(data) : signInScreen();
  } catch (error) {
    if (local) signInScreen(error.message);
    else if (!$('loginCard').hidden && !$('loginBtn').disabled && !$('loginError').textContent) {
      $('loginError').textContent = error.message;
    }
  }
}
start();
