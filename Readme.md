## Google Calendar Operator

Google Workspace Add-on cho Google Calendar, viết bằng Google Apps Script và Advanced Calendar API v3.

### Cấu trúc mã nguồn

- `Ui.gs`: CardService UI và các action handler.
- `Logic.gs`: xử lý bộ lọc, phân trang và quy tắc xóa.
- `GoogleCalendarApi.gs`: lớp gọi Advanced Calendar API v3.

### Chức năng

- Chỉ liệt kê các lịch mà người dùng có quyền `writer` hoặc `owner`.
- Lọc theo khoảng ngày, tiêu đề (`summary`) chứa chuỗi, và iCal UID chứa chuỗi. Mọi điều kiện đều tùy chọn.
- Hiển thị sự kiện theo từng trang 25 mục. Điều kiện title dùng tham số `q` của Calendar API; điều kiện iCal UID dạng "chứa" được lọc phía add-on trước khi phân trang để không bỏ sót kết quả ở các trang sau.
- Xóa toàn bộ kết quả khớp bộ lọc sau khi người dùng xác nhận, bao gồm cả các trang chưa hiển thị.

### Cài đặt

1. Tạo Apps Script project mới và chép `Ui.gs`, `Logic.gs`, `GoogleCalendarApi.gs`, `appsscript.json` vào project.
2. Trong Apps Script Editor, mở **Services** và thêm **Google Calendar API** (v3).
3. Trong Google Cloud project liên kết, bật **Google Calendar API** nếu chưa được bật.
4. Deploy dưới dạng **Google Workspace Add-on** và cài đặt thử nghiệm cho tài khoản cần dùng.

Add-on yêu cầu quyền đọc/ghi lịch vì hành động xóa là không thể hoàn tác.

### Debug lỗi

Mỗi lỗi callback được ghi bằng cả `console.log` và `Logger.log`, kèm mã lỗi ngắn hiển thị trên add-on. Sau khi tái hiện lỗi, mở **Apps Script > Executions**, chọn lần chạy có mã tương ứng, rồi xem **Logs** để xem API call, số bản ghi và stack trace. Log không ghi tiêu đề hoặc iCal UID của sự kiện.

Date picker được chuẩn hóa ở UTC khi chuyển đổi giữa `msSinceEpoch` và `yyyy-MM-dd`; mốc tìm kiếm Calendar API vẫn tính theo timezone của Apps Script.
