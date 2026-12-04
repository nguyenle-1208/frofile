// ===== DỮ LIỆU CHI TIẾT DỰ ÁN =====
var duAn = [
  {
    ten: "Website bán hàng",
    bai: "Cửa hàng điện tử cần một trang web để giới thiệu và bán hàng.",
    cn: "Xem danh sách sản phẩm, liên hệ với người bán .",
    dg: "Tự thiết kế giao diện và viết toàn bộ code.",
    kk: "Bố cục và thiết kế",
    kq: "Hiểu rõ hơn về grid trong css ."
  },
  {
    ten: "Website chỉnh ảnh có hộ  trợ AI",
    bai: "Cần một wed chỉnh nhanh chóng ",
    cn: "Cho phép chỉnh sửa ảnh một cách nhanh chóng ",
    dg: "Thiết kế bố cục và viết HTML, CSS.",
    kk: "Tích Hợp Ai để nó hoạt động hiệu quả",
    kq: "Chỉnh được ảnh chưa tới 2 giây và hiểu thêm về JavaScript"
  },
  {
    ten: "Ứng dụng giả lập màu recipe Lab,",
    bai: "Cần một app có thể chỉnh màu nhanh chóng trên máy ảnh ",
    cn: "Cho phép chỉnh giả lập 100 màu khác nhau trên máy ảnh ",
    dg: "Hỗ trợ trong việc viết và hoàn thiện c/C#",
    kk: "Khi cài lên máy dễ gây nóng máy  ",
    kq: "Chỉnh Được nhiều màu ảnh ưng ý ,hiểu thêm về c/c#"
  }
];

// ===== 1. MENU ĐIỆN THOẠI =====
var menuBtn = document.getElementById("menuBtn");
var menu = document.getElementById("menu");

function doiMenu() {
  menu.classList.toggle("open");
}
menuBtn.addEventListener("click", doiMenu);

// bấm vào link thì đóng menu
var links = menu.querySelectorAll("a");
for (var i = 0; i < links.length; i++) {
  links[i].addEventListener("click", function () {
    menu.classList.remove("open");
  });
}

// ===== 2. LỌC DỰ ÁN =====
var nutLoc = document.querySelectorAll(".loc");
var cacDuAn = document.querySelectorAll(".project");

function locDuAn(e) {
  var nhom = e.target.dataset.nhom;
  for (var i = 0; i < nutLoc.length; i++) {
    nutLoc[i].classList.remove("active");
  }
  e.target.classList.add("active");
  for (var j = 0; j < cacDuAn.length; j++) {
    if (nhom == "all" || cacDuAn[j].dataset.nhom == nhom) {
      cacDuAn[j].style.display = "block";
    } else {
      cacDuAn[j].style.display = "none";
    }
  }
}
for (var k = 0; k < nutLoc.length; k++) {
  nutLoc[k].addEventListener("click", locDuAn);
}

// ===== 3. MỞ VÀ ĐÓNG CHI TIẾT =====
var modal = document.getElementById("modal");
var nutChiTiet = document.querySelectorAll(".chitiet");

function moModal(e) {
  var d = duAn[e.target.dataset.id];
  document.getElementById("mTen").textContent = d.ten;
  document.getElementById("mBai").textContent = d.bai;
  document.getElementById("mCn").textContent = d.cn;
  document.getElementById("mDg").textContent = d.dg;
  document.getElementById("mKk").textContent = d.kk;
  document.getElementById("mKq").textContent = d.kq;
  modal.hidden = false;
}
function dongModal() {
  modal.hidden = true;
}
for (var m = 0; m < nutChiTiet.length; m++) {
  nutChiTiet[m].addEventListener("click", moModal);
}
document.getElementById("dong").addEventListener("click", dongModal);
// bấm Escape để đóng
document.addEventListener("keydown", function (e) {
  if (e.key == "Escape") dongModal();
});
// bấm ra ngoài hộp cũng đóng
modal.addEventListener("click", function (e) {
  if (e.target == modal) dongModal();
});

// ===== 4. KIỂM TRA FORM =====
var form = document.getElementById("form");

function kiemTra(e) {
  e.preventDefault(); // không cho tải lại trang
  var ten = document.getElementById("ten").value.trim();
  var email = document.getElementById("email").value.trim();
  var chude = document.getElementById("chude").value.trim();
  var noidung = document.getElementById("noidung").value.trim();
  var ok = true;

  // xóa lỗi cũ
  document.getElementById("loiTen").textContent = "";
  document.getElementById("loiEmail").textContent = "";
  document.getElementById("loiChude").textContent = "";
  document.getElementById("loiNoidung").textContent = "";
  document.getElementById("ketqua").textContent = "";

  if (ten == "") {
    document.getElementById("loiTen").textContent = "Vui lòng nhập họ tên.";
    ok = false;
  }
  if (email == "") {
    document.getElementById("loiEmail").textContent = "Vui lòng nhập email.";
    ok = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    document.getElementById("loiEmail").textContent = "Email chưa đúng định dạng.";
    ok = false;
  }
  if (chude.length < 5) {
    document.getElementById("loiChude").textContent = "Chủ đề cần ít nhất 5 ký tự.";
    ok = false;
  }
  if (noidung.length < 20) {
    document.getElementById("loiNoidung").textContent = "Nội dung cần ít nhất 20 ký tự.";
    ok = false;
  }

  if (ok) {
    document.getElementById("ketqua").textContent =
      "Dữ liệu đã nhập hợp lệ. ";
  }
}
form.addEventListener("submit", kiemTra);

// ===== 5. SÁNG / TỐI =====
var themeBtn = document.getElementById("themeBtn");

function datTheme(toi) {
  if (toi) {
    document.body.classList.add("dark");
    themeBtn.textContent = "☀️";
  } else {
    document.body.classList.remove("dark");
    themeBtn.textContent = "🌙";
  }
}
themeBtn.addEventListener("click", function () {
  var toi = !document.body.classList.contains("dark");
  datTheme(toi);
  localStorage.setItem("theme", toi ? "dark" : "light");
});
// lấy lựa chọn đã lưu
datTheme(localStorage.getItem("theme") == "dark");

// ===== 6. VỀ ĐẦU TRANG VÀ NĂM =====
document.getElementById("topBtn").addEventListener("click", function () {
  window.scrollTo({ top: 0, behavior: "smooth" });
});
document.getElementById("nam").textContent = new Date().getFullYear();
