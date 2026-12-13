/**
 * Cấu hình hệ thống Kho Đề Thi THPT Ea H'leo
 * Dán URL Web App của Google Apps Script vào APPS_SCRIPT_URL bên dưới sau khi Deploy.
 */
window.APP_CONFIG = {
  SCHOOL_NAME: "TRƯỜNG THPT EA H'LEO",
  APP_TITLE: "Kho Lưu Trữ & Đánh Giá Đề Thi",
  // Thay URL này bằng URL Web App sau khi Deploy Code.gs
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbxK1afyhyU0F1FkEnHl4iwTn7zw2sCeCn3gETS0V57zbjvVCMOyHKWwESTxQwLUNLv2oA/exec",
  GRADES: ["Khối 10", "Khối 11", "Khối 12"],
  EXAM_TYPES: [
    "Giữa kỳ 1",
    "Cuối kỳ 1",
    "Giữa kỳ 2",
    "Cuối kỳ 2",
    "Đề Học sinh giỏi"
  ],
  SUBJECTS: [
    "Toán",
    "Ngữ văn",
    "Tiếng Anh",
    "Vật lý",
    "Hóa học",
    "Sinh học",
    "Lịch sử",
    "Địa lý",
    "GDCD / KTPL",
    "Tin học",
    "Công nghệ",
    "GDTC",
    "GDQP-AN"
  ],
  DEPARTMENTS: [
    "Tổ Toán - Tin",
    "Tổ Ngữ văn",
    "Tổ Ngoại ngữ",
    "Tổ Lý - Công nghệ",
    "Tổ Hóa - Sinh",
    "Tổ Sử - Địa - GDCD",
    "Tổ GDTC - QP",
    "Ban Giám Hiệu"
  ]
};
