// ===================== Khai báo chung =====================
const $ = (sel) => document.querySelector(sel);
const canvas = $('#canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

const MAX_SIZE = 1600; // kích thước tối đa để xử lý nhanh
const HISTORY_LIMIT = 30;

const DEFAULTS = {
  brightness: 0, contrast: 0, saturation: 0, warmth: 0,
  sharpen: 0, denoise: 0,
  black: 0, white: 255,          // điểm đen / trắng (dùng cho tự động làm đẹp)
  wbR: 1, wbG: 1, wbB: 1,        // hệ số cân bằng màu trắng
  filter: 'none'
};

let settings = { ...DEFAULTS };
let baseData = null;             // ảnh gốc (ImageData)
let baseW = 0, baseH = 0;
let history = [];                // lịch sử thiết lập để hoàn tác
let pending = null;              // trạng thái trước khi kéo thanh trượt
let showingOriginal = false;

// ===================== Tải ảnh =====================
function loadFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    return toast('⚠️ Vui lòng chọn file ảnh');
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const scale = Math.min(1, MAX_SIZE / Math.max(img.width, img.height));
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);

    baseData = makeImageData(img, w, h);
    baseW = w; baseH = h;
    canvas.width = w; canvas.height = h;

    settings = { ...DEFAULTS };
    history = [];
    $('#dropZone').classList.add('hidden');
    $('#canvasWrap').classList.remove('hidden');

    syncControls();
    updateButtons();
    render();
    URL.revokeObjectURL(url);
    toast('✅ Đã tải ảnh');
  };
  img.src = url;
}

function makeImageData(source, w, h) {
  const tmp = document.createElement('canvas');
  tmp.width = w; tmp.height = h;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(source, 0, 0, w, h);
  return tctx.getImageData(0, 0, w, h);
}

// Xoay hoặc lật ảnh gốc
function transformBase(kind) {
  if (!baseData) return;
  const src = document.createElement('canvas');
  src.width = baseW; src.height = baseH;
  src.getContext('2d').putImageData(baseData, 0, 0);

  const rotate = kind === 'rotate';
  const w = rotate ? baseH : baseW;
  const h = rotate ? baseW : baseH;

  const t = document.createElement('canvas');
  t.width = w; t.height = h;
  const c = t.getContext('2d');
  c.translate(w, 0);
  if (rotate) {
    c.rotate(Math.PI / 2);
  } else {
    c.scale(-1, 1);
  }
  c.drawImage(src, 0, 0);

  baseW = w; baseH = h;
  canvas.width = w; canvas.height = h;
  baseData = t.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h);
  render();
}

// ===================== Xử lý ảnh =====================
function render() {
  if (!baseData) return;
  const w = baseW, h = baseH;

  if (showingOriginal) {
    ctx.putImageData(baseData, 0, 0);
    return;
  }

  const s = settings;
  const src = baseData.data;
  const out = new Uint8ClampedArray(src.length);

  // Hệ số tương phản (công thức chuẩn)
  const c = s.contrast * 2.55;
  const cf = (259 * (c + 255)) / (255 * (259 - c));
  const sat = 1 + s.saturation / 100;
  const scale = 255 / Math.max(1, s.white - s.black);
  const warmR = 1 + (s.warmth / 100) * 0.25;
  const warmB = 1 - (s.warmth / 100) * 0.25;
  const bright = s.brightness * 2.55 * 0.6;

  for (let i = 0; i < src.length; i += 4) {
    let r = src[i] * s.wbR * warmR;
    let g = src[i + 1] * s.wbG;
    let b = src[i + 2] * s.wbB * warmB;

    // 1. Điểm đen / trắng
    r = (r - s.black) * scale;
    g = (g - s.black) * scale;
    b = (b - s.black) * scale;

    // 2. Độ sáng
    r += bright; g += bright; b += bright;

    // 3. Tương phản
    r = cf * (r - 128) + 128;
    g = cf * (g - 128) + 128;
    b = cf * (b - 128) + 128;

    // 4. Bão hòa
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    r = gray + (r - gray) * sat;
    g = gray + (g - gray) * sat;
    b = gray + (b - gray) * sat;

    // 5. Bộ lọc
    if (s.filter === 'bw') {
      const L = 0.299 * r + 0.587 * g + 0.114 * b;
      r = g = b = L;
    } else if (s.filter === 'sepia') {
      const nr = 0.393 * r + 0.769 * g + 0.189 * b;
      const ng = 0.349 * r + 0.686 * g + 0.168 * b;
      const nb = 0.272 * r + 0.534 * g + 0.131 * b;
      r = nr; g = ng; b = nb;
    }

    out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = 255;
  }

  let result = out;
  if (s.denoise > 0) result = denoise(result, w, h, s.denoise / 100);
  if (s.sharpen > 0) result = sharpen(result, w, h, s.sharpen / 100);

  ctx.putImageData(new ImageData(result, w, h), 0, 0);
}

// Khử nhiễu kiểu "bảo toàn cạnh": chỉ trung bình các điểm có màu gần giống nhau
function denoise(src, w, h, amt) {
  const out = new Uint8ClampedArray(src);
  const THRESHOLD = 60;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      let sr = 0, sg = 0, sb = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const j = ((y + dy) * w + (x + dx)) * 4;
          const d = Math.abs(src[j] - src[i]) +
                    Math.abs(src[j + 1] - src[i + 1]) +
                    Math.abs(src[j + 2] - src[i + 2]);
          if (d <= THRESHOLD) {
            sr += src[j]; sg += src[j + 1]; sb += src[j + 2]; n++;
          }
        }
      }
      out[i]     = src[i]     * (1 - amt) + (sr / n) * amt;
      out[i + 1] = src[i + 1] * (1 - amt) + (sg / n) * amt;
      out[i + 2] = src[i + 2] * (1 - amt) + (sb / n) * amt;
    }
  }
  return out;
}

// Làm nét bằng kỹ thuật Unsharp Mask
function sharpen(src, w, h, amt) {
  const out = new Uint8ClampedArray(src);
  const k = amt * 1.5;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            sum += src[((y + dy) * w + (x + dx)) * 4 + ch];
          }
        }
        const blur = sum / 9;
        out[i + ch] = src[i + ch] + k * (src[i + ch] - blur);
      }
    }
  }
  return out;
}

// ===================== Tính năng AI (phân tích tự động) =====================
// đây là các thuật toán phân tích thống kê ảnh, chạy hoàn toàn trên trình duyệt.

// Tự động làm đẹp: tìm điểm đen/trắng theo histogram độ sáng
function autoEnhance() {
  if (!baseData) return;
  const d = baseData.data;
  const hist = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const L = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    hist[L]++; n++;
  }

  let acc = 0, lo = 0, hi = 255;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * 0.01) { lo = v; break; } }
  acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * 0.99) { hi = v; break; } }

  commit(() => {
    settings.black = lo;
    settings.white = Math.max(hi, lo + 10);
    settings.contrast = 10;
    settings.saturation = 15;
  });
  toast('✨ Đã tự động cân bằng sáng & tương phản');
}

// Cân bằng màu trắng: giả định trung bình màu của ảnh nên là xám trung tính
function autoWhiteBalance() {
  if (!baseData) return;
  const d = baseData.data;
  let sr = 0, sg = 0, sb = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; n++;
  }
  const mr = sr / n || 1, mg = sg / n || 1, mb = sb / n || 1;
  const avg = (mr + mg + mb) / 3;
  const clamp = (v) => Math.min(2, Math.max(0.5, v));

  commit(() => {
    settings.wbR = clamp(avg / mr);
    settings.wbG = clamp(avg / mg);
    settings.wbB = clamp(avg / mb);
  });
  toast('🎨 Đã cân bằng màu trắng');
}

// ===================== Lịch sử & thiết lập =====================
function commit(mutator) {
  history.push(JSON.stringify(settings));
  if (history.length > HISTORY_LIMIT) history.shift();
  mutator();
  syncControls();
  updateButtons();
  render();
}

function commitPending() {
  if (pending) {
    history.push(pending);
    if (history.length > HISTORY_LIMIT) history.shift();
    pending = null;
    updateButtons();
  }
}

function undo() {
  if (!history.length) return;
  settings = JSON.parse(history.pop());
  syncControls();
  updateButtons();
  render();
  toast('↶ Đã hoàn tác');
}

// Đồng bộ giao diện với settings
function syncControls() {
  document.querySelectorAll('input.adj').forEach((input) => {
    input.value = settings[input.id];
    $('#v-' + input.id).textContent = settings[input.id];
  });
  document.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === settings.filter);
  });
}

function updateButtons() {
  const hasImage = !!baseData;
  $('#undoBtn').disabled = history.length === 0;
  $('#resetBtn').disabled = !hasImage;
  $('#downloadBtn').disabled = !hasImage;
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2200);
}

// ===================== Sự kiện =====================
// Thanh trượt: cập nhật tức thì, ghi lịch sử khi thả chuột
document.querySelectorAll('input.adj').forEach((input) => {
  input.addEventListener('pointerdown', () => { pending = JSON.stringify(settings); });
  input.addEventListener('input', () => {
    settings[input.id] = Number(input.value);
    $('#v-' + input.id).textContent = input.value;
    render();
  });
  input.addEventListener('change', commitPending);
});

// Nút bộ lọc
document.querySelectorAll('[data-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!baseData) return;
    commit(() => { settings.filter = btn.dataset.filter; });
  });
});

// Nút AI
const aiActions = {
  enhance: autoEnhance,
  wb: autoWhiteBalance,
  denoise: () => commit(() => { settings.denoise = 60; }),
  sharp: () => commit(() => { settings.sharpen = 60; })
};
document.querySelectorAll('[data-ai]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!baseData) return toast('⚠️ Hãy mở ảnh trước');
    aiActions[btn.dataset.ai]();
  });
});

// Mở file
$('#openBtn').addEventListener('click', () => $('#fileInput').click());
$('#pickBtn').addEventListener('click', () => $('#fileInput').click());
$('#fileInput').addEventListener('change', (e) => loadFile(e.target.files[0]));

// Kéo thả ảnh
const dropZone = $('#dropZone');
window.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
window.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  loadFile(e.dataTransfer.files[0]);
});

// Xoay / lật / hoàn tác / đặt lại / tải xuống
$('#rotateBtn').addEventListener('click', () => transformBase('rotate'));
$('#flipBtn').addEventListener('click', () => transformBase('flip'));
$('#undoBtn').addEventListener('click', undo);
$('#resetBtn').addEventListener('click', () => commit(() => { settings = { ...DEFAULTS }; }));
$('#downloadBtn').addEventListener('click', () => {
  canvas.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'photoai.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, 'image/png');
});

// Giữ nút để xem ảnh gốc
const compareBtn = $('#compareBtn');
const showOriginal = (on) => { showingOriginal = on; render(); };
compareBtn.addEventListener('pointerdown', () => showOriginal(true));
compareBtn.addEventListener('pointerup', () => showOriginal(false));
compareBtn.addEventListener('pointerleave', () => showOriginal(false));
compareBtn.addEventListener('pointercancel', () => showOriginal(false));

// Phím tắt Ctrl+Z
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undo();
  }
});

updateButtons();
