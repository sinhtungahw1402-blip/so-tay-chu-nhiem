import { BulkSendTarget } from '../components/BulkSendModal';
import { cleanPhoneNumber } from './zalo';

// Đổi tiền tố để dấu trang bản cũ (có thể gửi nhầm người) không đọc được dữ liệu mới
export const ZALO_BATCH_PREFIX = 'SCN_ZALO_BATCH3:';

interface ScriptTarget {
  index: number;
  studentName: string;
  phone: string;
  message: string;
  status: 'idle' | 'sending' | 'success' | 'failed';
  reason: string;
}

function mapTargetsForScript(targets: BulkSendTarget[]): ScriptTarget[] {
  return targets.map((t, idx) => ({
    index: idx + 1,
    studentName: t.student.name,
    phone: cleanPhoneNumber(t.student.parentPhone),
    message: t.message,
    status: 'idle',
    reason: '',
  }));
}

/**
 * Tạo chuỗi dữ liệu chuẩn để nạp vào Bookmarklet (không cần mở F12).
 */
export function generateZaloWebBatchPayload(
  targets: BulkSendTarget[],
  className: string,
  reportTitle?: string
): string {
  const payload = {
    className,
    reportTitle: reportTitle || '',
    targets: mapTargetsForScript(targets),
  };
  return `${ZALO_BATCH_PREFIX}${JSON.stringify(payload)}`;
}

/**
 * Sinh phần lõi JavaScript điều khiển bảng gửi tin tự động trên Zalo Web.
 * Dùng chung cho cả Bookmarklet (không cần F12) và Console F12.
 * Lưu ý: Không dùng comment "//" bên trong chuỗi JS để an toàn khi nén thành URL Bookmarklet.
 */
function buildZaloWebRunnerScript(embeddedPayloadExpr: string): string {
  return `(function() {
  if (window.__SOCHUNIEM_RUNNING__) {
    var existing = document.getElementById('sochunhiem-auto-panel');
    if (existing) {
      existing.style.display = 'flex';
      alert('Bảng gửi tin tự động Sổ Chủ Nhiệm đang mở sẵn ở góc phải màn hình Zalo!');
      return;
    }
  }
  window.__SOCHUNIEM_RUNNING__ = true;

  var BATCH_PREFIX = ${JSON.stringify(ZALO_BATCH_PREFIX)};
  var initialData = ${embeddedPayloadExpr};
  var className = (initialData && initialData.className) || 'Lớp';
  var scriptSubTitle = (initialData && initialData.reportTitle)
    ? ('Tự động gửi ' + initialData.reportTitle)
    : 'Tự động gửi tin nhắn nề nếp riêng cho phụ huynh';
  var targets = (initialData && Array.isArray(initialData.targets)) ? initialData.targets : [];

  var isRunning = false;
  var delaySec = 3;
  var askEach = true;

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var panel = document.createElement('div');
  panel.id = 'sochunhiem-auto-panel';
  panel.style.cssText = "position:fixed;top:65px;right:25px;width:385px;max-height:85vh;background:#ffffff;border-radius:20px;box-shadow:0 20px 40px rgba(0,0,0,0.25),0 0 0 1px rgba(0,0,0,0.08);z-index:9999999;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;display:flex;flex-direction:column;overflow:hidden;color:#1e293b;font-size:13px;line-height:1.4;";

  panel.innerHTML = [
    '<div style="background:linear-gradient(135deg,#0068ff 0%,#0050c8 100%);color:white;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;">',
      '<div>',
        '<div style="font-weight:800;font-size:14px;display:flex;align-items:center;gap:6px;">',
          '<span id="scn-header-title">🏫 Sổ Chủ Nhiệm Lớp ' + esc(className) + '</span>',
          '<span style="background:#fef08a;color:#854d0e;font-size:10px;padding:2px 6px;border-radius:10px;font-weight:900;">TỰ ĐỘNG v3</span>',
        '</div>',
        '<div id="scn-header-subtitle" style="font-size:11px;opacity:0.9;margin-top:2px;">' + esc(scriptSubTitle) + '</div>',
      '</div>',
      '<button id="scn-close-btn" style="background:rgba(255,255,255,0.2);border:none;color:white;width:28px;height:28px;border-radius:50%;cursor:pointer;font-size:16px;font-weight:bold;">✕</button>',
    '</div>',

    '<div id="scn-paste-area" style="padding:14px 16px;background:#fefce8;border-bottom:1px solid #fef08a;display:' + (targets.length ? 'none' : 'block') + ';">',
      '<div style="font-weight:800;font-size:12px;color:#854d0e;margin-bottom:6px;">📋 Dán danh sách học sinh vào ô dưới đây (Ctrl + V):</div>',
      '<textarea id="scn-paste-input" rows="3" placeholder="Nhấn Ctrl+V để dán dữ liệu đã sao chép từ Sổ Chủ Nhiệm..." style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1.5px solid #f59e0b;font-size:12px;font-family:monospace;outline:none;resize:none;"></textarea>',
      '<div id="scn-paste-error" style="font-size:11px;color:#e11d48;margin-top:4px;display:none;"></div>',
    '</div>',

    '<div id="scn-main-area" style="display:' + (targets.length ? 'flex' : 'none') + ';flex-direction:column;flex:1;overflow:hidden;">',
      '<div style="padding:12px 16px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;">',
        '<div>',
          '<span style="font-weight:700;color:#334155;">Danh sách: </span>',
          '<strong id="scn-count-total" style="color:#0068ff;">' + targets.length + '</strong> học sinh',
        '</div>',
        '<div style="display:flex;align-items:center;gap:8px;">',
          '<span style="font-size:11px;color:#64748b;">Nghỉ giữa tin:</span>',
          '<select id="scn-delay-select" style="padding:2px 6px;border-radius:8px;border:1px solid #cbd5e1;font-size:11px;font-weight:bold;">',
            '<option value="2">2 giây</option>',
            '<option value="3" selected>3 giây (chuẩn)</option>',
            '<option value="4">4 giây (an toàn)</option>',
            '<option value="5">5 giây</option>',
          '</select>',
        '</div>',
      '</div>',

      '<div style="padding:12px 16px 8px;background:#ffffff;">',
        '<div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;margin-bottom:4px;">',
          '<span id="scn-status-label" style="color:#475569;">Sẵn sàng</span>',
          '<span id="scn-progress-text" style="color:#0068ff;">0 / ' + targets.length + '</span>',
        '</div>',
        '<div style="width:100%;height:6px;background:#e2e8f0;border-radius:10px;overflow:hidden;">',
          '<div id="scn-progress-bar" style="width:0%;height:100%;background:#0068ff;transition:width 0.3s;"></div>',
        '</div>',
      '</div>',

      '<label style="display:flex;gap:6px;align-items:flex-start;padding:4px 16px 8px;font-size:11px;color:#9f1239;cursor:pointer;">',
        '<input id="scn-ask-each" type="checkbox" checked style="margin-top:2px;">',
        '<span>Hỏi lại trước khi gửi từng em (nên bật cho đến khi thấy công cụ luôn mở đúng phụ huynh)</span>',
      '</label>',

      '<div id="scn-list-container" style="flex:1;overflow-y:auto;max-height:280px;padding:4px 16px;"></div>',

      '<div style="padding:14px 16px;background:#f8fafc;border-top:1px solid #e2e8f0;display:flex;gap:8px;">',
        '<button id="scn-start-btn" style="flex:1;background:#0068ff;color:white;border:none;padding:10px 14px;border-radius:12px;font-weight:800;font-size:13px;cursor:pointer;box-shadow:0 4px 12px rgba(0,104,255,0.3);">▶ BẮT ĐẦU GỬI TỰ ĐỘNG</button>',
        '<button id="scn-stop-btn" style="background:#e2e8f0;color:#475569;border:none;padding:10px 14px;border-radius:12px;font-weight:700;font-size:12px;cursor:pointer;display:none;">⏹ Dừng lại</button>',
      '</div>',
    '</div>'
  ].join('');

  document.body.appendChild(panel);

  var headerTitle = document.getElementById('scn-header-title');
  var headerSubtitle = document.getElementById('scn-header-subtitle');
  var pasteArea = document.getElementById('scn-paste-area');
  var pasteInput = document.getElementById('scn-paste-input');
  var pasteError = document.getElementById('scn-paste-error');
  var mainArea = document.getElementById('scn-main-area');
  var countTotal = document.getElementById('scn-count-total');
  var listContainer = document.getElementById('scn-list-container');
  var startBtn = document.getElementById('scn-start-btn');
  var stopBtn = document.getElementById('scn-stop-btn');
  var progressBar = document.getElementById('scn-progress-bar');
  var progressText = document.getElementById('scn-progress-text');
  var statusLabel = document.getElementById('scn-status-label');
  var delaySelect = document.getElementById('scn-delay-select');
  var closeBtn = document.getElementById('scn-close-btn');

  document.getElementById('scn-ask-each').onchange = function(e) {
    askEach = e.target.checked;
  };

  function renderList() {
    listContainer.innerHTML = targets.map(function(t, i) {
      var badge = '';
      if (t.status === 'idle') badge = '<span style="color:#94a3b8;">Chờ</span>';
      else if (t.status === 'sending') badge = '<span style="color:#0068ff;">Đang gửi...</span>';
      else if (t.status === 'success') badge = '<span style="color:#16a34a;background:#dcfce7;padding:2px 6px;border-radius:6px;">✓ Đã gửi</span>';
      else if (t.status === 'failed') badge = '<span style="color:#e11d48;background:#ffe4e6;padding:2px 6px;border-radius:6px;">✕ Chưa gửi</span>';

      return [
        '<div id="scn-item-' + i + '" style="padding:8px 0;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #f1f5f9;font-size:12px;">',
          '<div style="min-width:0;flex:1;">',
            '<div style="font-weight:700;color:#1e293b;">' + t.index + '. ' + esc(t.studentName) + '</div>',
            '<div style="font-size:11px;color:#64748b;font-family:monospace;">' + esc(t.phone || 'Chưa có SĐT') + '</div>',
            (t.reason ? '<div style="font-size:10px;color:#e11d48;margin-top:2px;">⚠️ ' + esc(t.reason) + '</div>' : ''),
          '</div>',
          '<div id="scn-badge-' + i + '" style="margin-left:8px;font-weight:700;font-size:11px;">' + badge + '</div>',
        '</div>'
      ].join('');
    }).join('');
  }

  function applyParsedPayload(rawText) {
    if (!rawText || isRunning) return false;
    var trimmed = rawText.trim();
    var idx = trimmed.indexOf(BATCH_PREFIX);
    if (idx === -1) return false;
    try {
      var parsed = JSON.parse(trimmed.slice(idx + BATCH_PREFIX.length));
      if (!parsed || !Array.isArray(parsed.targets) || parsed.targets.length === 0) return false;
      className = parsed.className || 'Lớp';
      scriptSubTitle = parsed.reportTitle ? ('Tự động gửi ' + parsed.reportTitle) : 'Tự động gửi tin nhắn nề nếp riêng cho phụ huynh';
      targets = parsed.targets;
      headerTitle.innerText = '🏫 Sổ Chủ Nhiệm Lớp ' + className;
      headerSubtitle.innerText = scriptSubTitle;
      countTotal.innerText = String(targets.length);
      statusLabel.innerText = 'Sẵn sàng';
      progressText.innerText = '0 / ' + targets.length;
      progressBar.style.width = '0%';
      startBtn.innerText = '▶ BẮT ĐẦU GỬI TỰ ĐỘNG';
      startBtn.style.display = 'block';
      stopBtn.style.display = 'none';
      pasteArea.style.display = 'none';
      mainArea.style.display = 'flex';
      renderList();
      return true;
    } catch (err) {
      return false;
    }
  }

  if (targets.length > 0) {
    renderList();
  } else {
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(function(clipText) {
        if (targets.length === 0 && !isRunning) {
          if (!applyParsedPayload(clipText)) {
            pasteInput.focus();
          }
        }
      }).catch(function() {
        pasteInput.focus();
      });
    }
    pasteInput.addEventListener('input', function() {
      if (applyParsedPayload(pasteInput.value)) {
        pasteError.style.display = 'none';
      } else if (pasteInput.value.trim().length > 0) {
        pasteError.innerText = 'Dữ liệu chưa đúng định dạng. Vui lòng bấm nút "Sao chép dữ liệu gửi" trong Sổ Chủ Nhiệm rồi dán lại!';
        pasteError.style.display = 'block';
      }
    });
  }

  closeBtn.onclick = function() {
    if (isRunning && !confirm('Quá trình gửi đang diễn ra, bạn có chắc chắn muốn đóng?')) return;
    isRunning = false;
    window.__SOCHUNIEM_RUNNING__ = false;
    panel.remove();
  };

  delaySelect.onchange = function(e) {
    delaySec = parseInt(e.target.value, 10) || 3;
  };

  function sleep(ms) {
    return new Promise(function(resolve) { setTimeout(resolve, ms); });
  }

  function setInputValue(inputEl, val) {
    var descriptor = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
    if (descriptor && descriptor.set) {
      descriptor.set.call(inputEl, val);
    } else {
      inputEl.value = val;
    }
    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
    inputEl.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function triggerFullClick(el) {
    if (!el) return;
    var rect = el.getBoundingClientRect();
    var opts = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2
    };
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(function(evtType) {
      el.dispatchEvent(new MouseEvent(evtType, opts));
    });
    if (typeof el.click === 'function') {
      el.click();
    }
  }

  function textOf(el) {
    if (!el) return '';
    return (el.innerText || el.textContent || '');
  }

  function isElementUsable(el) {
    if (!el) return false;
    if (el.disabled) return false;
    var ad = el.getAttribute && el.getAttribute('aria-disabled');
    if (ad === 'true') return false;
    var r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    if (!r || r.width <= 0 || r.height <= 0) return false;
    return true;
  }

  function getLiveChatInput() {
    return document.getElementById('richInput')
      || document.querySelector('#chatInput div[contenteditable]')
      || document.querySelector('div[contenteditable="true"].rich-input')
      || document.querySelector('div[contenteditable="true"].rich-text-input')
      || document.querySelector('#chatInput .rich-input');
  }

  function findZaloSendButton() {
    var selectors = [
      '#chatInput .send-msg-btn',
      '.send-msg-btn',
      '[data-translate-title="STR_SEND"]',
      '[data-translate-inner="STR_SEND"]',
      '#send-btn',
      '#sendBtn',
      '#send-msg-btn',
      '[data-id="btn_Send"]',
      '[data-id="btn_SendMsg"]',
      '.btn-send-msg',
      '.btn-send',
      '.chat-input__send',
      '[icon="Sent-msg_24_Line"]',
      '[class*="Sent-msg" i]'
    ];

    for (var s = 0; s < selectors.length; s++) {
      try {
        var found = document.querySelectorAll(selectors[s]);
        for (var f = 0; f < found.length; f++) {
          var el = found[f];
          if (panel.contains(el)) continue;
          if (!isElementUsable(el)) continue;
          return el;
        }
      } catch (e) {}
    }

    var normalGroup = document.querySelector('#chatInput .normal-buttons-group, .normal-buttons-group');
    if (normalGroup) {
      var btns = normalGroup.querySelectorAll('.chat-box-input-button, button, a, div[role="button"]');
      var rightmost = null;
      var maxR = -1;
      for (var b = 0; b < btns.length; b++) {
        if (!isElementUsable(btns[b])) continue;
        var br = btns[b].getBoundingClientRect();
        if (br.right > maxR) {
          maxR = br.right;
          rightmost = btns[b];
        }
      }
      if (rightmost) return rightmost;
    }

    return null;
  }

  function isFriendRequestPending() {
    var chatPane = document.getElementById('chatView')
      || document.getElementById('messageView')
      || document.querySelector('.chat-box-view')
      || document.querySelector('#chatInput');
    if (!chatPane) return false;
    var paneText = textOf(chatPane).toLowerCase();
    var phrases = [
      'đang chờ người này đồng ý',
      'đã gửi yêu cầu kết bạn',
      'chưa phải là bạn bè',
      'chưa là bạn bè',
      'chờ người này đồng ý'
    ];
    for (var i = 0; i < phrases.length; i++) {
      if (paneText.indexOf(phrases[i]) !== -1) return true;
    }
    return false;
  }

  function messageSnippet(message) {
    var lines = (message || '').split('\\n');
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].indexOf('Học sinh:') !== -1) return lines[i].slice(0, 40);
    }
    return (message || '').replace(/\\s+/g, ' ').slice(0, 40);
  }

  function countSentBubbles(snippet) {
    if (!snippet) return 0;
    var normSnippet = snippet.replace(/\\s+/g, ' ').trim();
    if (!normSnippet) return 0;
    var liveInput = getLiveChatInput();
    var chatInputRoot = document.getElementById('chatInput');
    var scope = document.getElementById('messageView')
      || document.querySelector('.message-view__scroll__inner')
      || document.getElementById('chatView')
      || document.body;
    var candidates = [];
    var all = scope.querySelectorAll('div, li, article, section');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (panel.contains(el)) continue;
      if (liveInput && (el === liveInput || el.contains(liveInput))) continue;
      if (chatInputRoot && (el === chatInputRoot || chatInputRoot.contains(el))) continue;
      var t = textOf(el).replace(/\\s+/g, ' ').trim();
      if (t.indexOf(normSnippet) === -1) continue;
      if (t.length > normSnippet.length + 800) continue;
      candidates.push({ el: el, len: t.length });
    }
    candidates.sort(function(a, b) { return a.len - b.len; });
    var kept = [];
    for (var j = 0; j < candidates.length; j++) {
      var cand = candidates[j].el;
      var dominated = false;
      for (var k = 0; k < kept.length; k++) {
        if (cand.contains(kept[k])) { dominated = true; break; }
      }
      if (!dominated) kept.push(cand);
    }
    return kept.length;
  }

  function verifySentMessage(message, beforeCount) {
    var snippet = messageSnippet(message);
    var after = countSentBubbles(snippet);
    return after > beforeCount;
  }

  async function submitChatMessage(message, beforeCount) {
    var tried = [];
    for (var attempt = 1; attempt <= 2; attempt++) {
      var sendBtn = findZaloSendButton();
      if (sendBtn && isElementUsable(sendBtn)) {
        triggerFullClick(sendBtn);
        var innerIcon = sendBtn.querySelector('i, svg');
        if (innerIcon) triggerFullClick(innerIcon);
        tried.push('bấm nút Gửi (lần ' + attempt + ')');
        await sleep(1200);
        if (verifySentMessage(message, beforeCount)) return { ok: true, tried: tried };
      }

      var liveInput = getLiveChatInput();
      if (!liveInput) return { ok: false, tried: tried, lostInput: true };

      var inputWrap = document.querySelector('#chatInput .chat-input-container');
      if (inputWrap) triggerFullClick(inputWrap);
      liveInput = getLiveChatInput() || liveInput;
      liveInput.contentEditable = 'true';
      liveInput.focus();
      await sleep(100);
      ['keydown', 'keypress', 'keyup'].forEach(function(type) {
        liveInput.dispatchEvent(new KeyboardEvent(type, {
          bubbles: true,
          cancelable: true,
          keyCode: 13,
          which: 13,
          key: 'Enter',
          code: 'Enter',
          shiftKey: false
        }));
      });
      tried.push('phím Enter (lần ' + attempt + ')');
      await sleep(1200);
      if (verifySentMessage(message, beforeCount)) return { ok: true, tried: tried };
      if (attempt < 2) await sleep(600);
    }
    return { ok: false, tried: tried };
  }

  function getChatTitle() {
    var spots = ['#header .header-title', '#header [class*="title"]', '#chatViewHeader [class*="title"]', '#chatView [class*="header"] [class*="title"]', 'header [class*="title"]'];
    for (var i = 0; i < spots.length; i++) {
      var list = document.querySelectorAll(spots[i]);
      for (var k = 0; k < list.length; k++) {
        if (panel.contains(list[k]) || !isElementUsable(list[k])) continue;
        var t = textOf(list[k]).replace(/\\s+/g, ' ').trim();
        if (t) return t.slice(0, 80);
      }
    }
    return '';
  }

  function visibleSearchItems() {
    var all = document.querySelectorAll('.global-search__item, [class*="search-item"], #contact-search-results [class*="item"]');
    return Array.prototype.filter.call(all, function(el) {
      return !panel.contains(el) && isElementUsable(el) && !(el.closest && el.closest('.conv-item'));
    });
  }

  function hasPhone(el, phone) {
    var sep = '[ .()\\u00a0-]*';
    var tail = phone.replace(/^0/, '').split('').join(sep);
    return new RegExp('(^|[^0-9])(0|84)' + sep + tail + '([^0-9]|$)').test(textOf(el));
  }

  function findPhoneResult(phone, oldItems) {
    var items = visibleSearchItems();
    var withPhone = items.filter(function(el) { return hasPhone(el, phone); });
    withPhone = withPhone.map(function(el) {
      return (el.closest && el.closest('.global-search__item')) || el;
    }).filter(function(el, i, list) {
      return list.indexOf(el) === i && !list.some(function(o) { return o !== el && el.contains(o); });
    });
    if (withPhone.length === 1) return { el: withPhone[0], sure: true, many: false };
    if (withPhone.length > 1) return { el: null, sure: false, many: true };
    var fresh = items.filter(function(el) { return oldItems.indexOf(el) === -1; });
    fresh = fresh.filter(function(el) {
      return !fresh.some(function(o) { return o !== el && o.contains(el); });
    });
    if (fresh.length === 1) return { el: fresh[0], sure: false, many: false };
    return { el: null, sure: false, many: fresh.length > 1 };
  }

  function cancelTarget(target, searchInput) {
    target.status = 'idle';
    renderList();
    setInputValue(searchInput, '');
  }

  async function sendToStudent(target) {
    target.status = 'sending';
    target.reason = '';
    renderList();
    statusLabel.innerText = 'Đang xử lý em ' + target.studentName + '...';

    if (!target.phone || target.phone.length < 9) {
      target.status = 'failed';
      target.reason = 'Số điện thoại không hợp lệ';
      renderList();
      return;
    }

    var searchInput = document.getElementById('contact-search-input')
      || document.querySelector('input[data-translate-placeholder*="SEARCH"]')
      || document.querySelector('input[placeholder*="Tìm kiếm"]');

    if (!searchInput) {
      target.status = 'failed';
      target.reason = 'Không tìm thấy ô tìm kiếm trên Zalo Web';
      renderList();
      return;
    }

    var titleBefore = getChatTitle();
    setInputValue(searchInput, '');
    await sleep(400);
    var oldItems = visibleSearchItems();
    searchInput.focus();
    setInputValue(searchInput, target.phone);

    var found = { el: null, sure: false, many: false };
    for (var w = 0; w < 12 && !found.sure && isRunning; w++) {
      await sleep(500);
      found = findPhoneResult(target.phone, oldItems);
    }
    if (!isRunning) { cancelTarget(target, searchInput); return; }

    if (!found.el) {
      target.status = 'failed';
      target.reason = found.many
        ? 'Tìm thấy nhiều kết quả, không chắc đâu là phụ huynh — hãy gửi thủ công em này'
        : 'Không tìm thấy tài khoản Zalo với SĐT này';
      renderList();
      setInputValue(searchInput, '');
      return;
    }

    triggerFullClick(found.el);
    await sleep(1400);

    var title = getChatTitle();
    var sameChat = !title || title === titleBefore;
    if (askEach || !found.sure || sameChat) {
      var ok = confirm('Gửi tin của em ' + target.studentName + ' (SĐT ' + target.phone + ')?\\n\\nKhung chat đang mở: ' + (title || 'không đọc được tên, hãy nhìn trên màn hình')
        + (found.sure ? '' : '\\n\\n⚠️ Zalo không hiện số điện thoại trong kết quả tìm.')
        + (sameChat ? '\\n\\n⚠️ Có thể khung chat chưa đổi sang người mới.' : '')
        + '\\n\\nBấm OK nếu ĐÚNG phụ huynh, Hủy để bỏ qua em này.');
      if (!ok) {
        target.status = 'failed';
        target.reason = 'Đã bỏ qua vì chưa chắc đúng phụ huynh';
        renderList();
        setInputValue(searchInput, '');
        return;
      }
    }

    if (isFriendRequestPending()) {
      target.status = 'failed';
      target.reason = 'Phụ huynh chưa đồng ý kết bạn nên Zalo chưa cho gửi tin — cần phụ huynh chấp nhận kết bạn trước, rồi gửi lại';
      renderList();
      setInputValue(searchInput, '');
      return;
    }

    var chatInput = getLiveChatInput();
    if (!chatInput) {
      target.status = 'failed';
      target.reason = 'Không tìm thấy khung nhập tin nhắn';
      renderList();
      return;
    }

    var beforeCount = countSentBubbles(messageSnippet(target.message));

    var inputWrap = document.querySelector('#chatInput .chat-input-container');
    if (inputWrap) triggerFullClick(inputWrap);
    chatInput = getLiveChatInput() || chatInput;
    chatInput.contentEditable = 'true';
    chatInput.focus();
    await sleep(100);

    chatInput = getLiveChatInput() || chatInput;
    chatInput.contentEditable = 'true';
    chatInput.focus();
    if (document.activeElement !== chatInput && !chatInput.contains(document.activeElement)) {
      target.status = 'failed';
      target.reason = 'Không đặt được con trỏ vào khung nhập tin nhắn';
      renderList();
      return;
    }
    if (!isRunning) { cancelTarget(target, searchInput); return; }
    document.execCommand('selectAll', false, null);
    document.execCommand('insertText', false, target.message);

    await sleep(900);

    var submitResult = await submitChatMessage(target.message, beforeCount);
    if (submitResult && submitResult.ok) {
      target.status = 'success';
    } else if (submitResult && submitResult.lostInput) {
      target.status = 'failed';
      target.reason = 'Khung nhập tin nhắn biến mất khi đang gửi — chưa xác minh được tin đã gửi, hãy gửi lại';
    } else {
      target.status = 'failed';
      target.reason = 'Đã dán tin nhưng không thấy tin nhắn xuất hiện trong khung chat (đã thử: ' + (submitResult && submitResult.tried ? submitResult.tried.join(', ') : 'bấm nút Gửi') + ')';
    }
    renderList();
  }

  var loopActive = false;

  async function startBulkSending() {
    if (loopActive) return;
    loopActive = true;
    isRunning = true;
    startBtn.style.display = 'none';
    stopBtn.style.display = 'block';

    var successCount = 0;
    var failedCount = 0;

    for (var i = 0; i < targets.length; i++) {
      if (!isRunning) break;
      progressText.innerText = (i + 1) + ' / ' + targets.length;
      progressBar.style.width = Math.round(((i + 1) / targets.length) * 100) + '%';

      if (targets[i].status === 'success') {
        successCount++;
        continue;
      }

      await sendToStudent(targets[i]);

      if (targets[i].status === 'success') successCount++;
      else if (targets[i].status === 'failed') failedCount++;

      if (i < targets.length - 1 && isRunning) {
        statusLabel.innerText = 'Đang nghỉ ' + delaySec + ' giây trước em tiếp theo...';
        await sleep(delaySec * 1000);
      }
    }

    var stopped = !isRunning;
    isRunning = false;
    loopActive = false;
    stopBtn.disabled = false;
    startBtn.style.display = 'block';
    if (stopped) {
      startBtn.innerText = '▶ GỬI TIẾP';
      stopBtn.style.display = 'none';
      statusLabel.innerText = 'Đã dừng lại: ' + successCount + ' em đã gửi';
      return;
    }
    startBtn.innerText = failedCount > 0 ? '↺ GỬI LẠI CÁC SỐ LỖI' : '✓ ĐÃ HOÀN TẤT TOÀN BỘ';
    stopBtn.style.display = 'none';
    if (failedCount > 0) {
      statusLabel.innerText = 'Đã kiểm tra xong: ' + successCount + ' đã gửi (đã xác minh), ' + failedCount + ' chưa gửi';
    } else {
      statusLabel.innerText = 'Đã kiểm tra xong: tất cả ' + successCount + ' em đã gửi (đã xác minh)';
    }

    if (failedCount > 0) {
      alert('⚠️ GỬI CHƯA XONG — chỉ tính là đã gửi khi thấy tin nhắn trong khung chat.\\n- Đã xác minh đã gửi: ' + successCount + ' em\\n- Chưa gửi được: ' + failedCount + ' em\\nBấm “GỬI LẠI CÁC SỐ LỖI” để thử lại các số chưa gửi, hoặc gửi thủ công cho các số này.');
    } else {
      alert('🎉 ĐÃ GỬI XONG TRÊN ZALO WEB!\\n- Đã xác minh đã gửi: ' + successCount + ' em\\n- Chưa gửi được: 0 em');
    }
  }

  startBtn.onclick = function() {
    if (!isRunning) {
      startBulkSending();
    }
  };

  stopBtn.onclick = function() {
    isRunning = false;
    stopBtn.disabled = true;
    statusLabel.innerText = 'Đang dừng, chờ xong em hiện tại...';
  };
})();`;
}

/**
 * Tạo đoạn mã JavaScript chạy trong Console (F12) trên Zalo Web (chat.zalo.me).
 */
export function generateZaloWebAutoScript(
  targets: BulkSendTarget[],
  className: string,
  reportTitle?: string
): string {
  const embedded = JSON.stringify({
    className,
    reportTitle: reportTitle || '',
    targets: mapTargetsForScript(targets),
  });
  return buildZaloWebRunnerScript(embedded);
}

/**
 * Tạo URL Bookmarklet (javascript:...) để kéo vào Thanh dấu trang Chrome/Edge.
 * Chạy trực tiếp khi bấm dấu trang trên Zalo Web, hoàn toàn KHÔNG cần mở F12.
 */
export function generateZaloWebBookmarklet(): string {
  const script = buildZaloWebRunnerScript('null');
  return `javascript:${encodeURIComponent(script)}`;
}
