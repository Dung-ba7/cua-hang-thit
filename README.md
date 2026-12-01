# FreshFoodManagement

Hệ thống quản lý thực phẩm sạch xây dựng theo mô hình **Java Web MVC (Jakarta Servlet + JSP + JSTL + SQL Server)**, sử dụng **Maven** để quản lý thư viện và build dự án.

> **Trạng thái hiện tại:** Bộ khung dự án (project scaffold). Các thư mục package trong `src/main/java` và `src/test/java` đang được giữ cấu trúc bằng file `.gitkeep` và sẽ được phát triển sau khi chốt thiết kế database.

---

## 1. Yêu cầu môi trường

- **JDK:** Java 25 (khai báo trong `pom.xml`)
- **Application Server:** Apache Tomcat 10.1+ hoặc Tomcat 11 (hỗ trợ Jakarta EE 6.0 / Servlet 6.0)
- **Database:** Microsoft SQL Server (driver `mssql-jdbc` đã khai báo sẵn trong `pom.xml`)
- **Build tool:** Đã tích hợp sẵn **Maven Wrapper** (`mvnw` / `mvnw.cmd`), không bắt buộc cài Maven rời
- **IDE khuyến nghị:** IntelliJ IDEA (Ultimate) hoặc NetBeans / Eclipse hỗ trợ Jakarta EE

---

## 2. Cấu trúc thư mục

```text
FreshFoodManagement/
├── .mvn/                         # Cấu hình Maven Wrapper
├── pom.xml                       # Khai báo dependencies & plugins của dự án
├── mvnw / mvnw.cmd               # Script chạy Maven Wrapper
├── .gitignore                    # Chặn file build (target/, out/), cấu hình IDE và secrets
└── src/
    ├── main/
    │   ├── java/com/freshfood/
    │   │   ├── controller/       # Servlet tiếp nhận request và điều hướng
    │   │   ├── dao/              # Truy vấn cơ sở dữ liệu (JDBC / SQL Server)
    │   │   ├── filter/           # Servlet Filter (encoding, phân quyền, ...)
    │   │   ├── model/            # Entity / JavaBean / DTO
    │   │   ├── service/          # Xử lý nghiệp vụ (Business Logic)
    │   │   └── util/             # Tiện ích dùng chung (DBContext, JSON, ...)
    │   ├── resources/
    │   │   └── db.properties.example  # File mẫu cấu hình kết nối SQL Server
    │   └── webapp/
    │       ├── index.jsp
    │       ├── assets/           # Tài nguyên tĩnh (css, js, images)
    │       └── WEB-INF/
    │           ├── web.xml
    │           └── views/        # Các trang JSP (không truy cập trực tiếp qua URL)
    └── test/
        ├── java/com/freshfood/util/
        └── resources/
```

> **Lưu ý:** Khi thêm file `.java` vào package nào, bạn có thể xóa file `.gitkeep` trong package đó.

---

## 3. Hướng dẫn setup cho thành viên mới

### Bước 1: Clone repository
```bash
git clone https://gitlab.com/tuanvm2-SWP391/fall2026-swp391.swp391_m_bl5-g1.git
cd fall2026-swp391.swp391_m_bl5-g1
```

### Bước 2: Mở dự án trên IDE
- Mở trực tiếp file `pom.xml` dưới dạng **Maven Project** (IntelliJ IDEA: *File → Open → chọn `pom.xml` → Open as Project*).
- Đợi IDE tự tải các dependency trong `pom.xml` và chọn **Project SDK = JDK 25**.
- Nếu dùng Lombok, bật **Enable annotation processing** trong phần cài đặt Compiler của IDE.

### Bước 3: Cấu hình kết nối Database (khi đã có DB)
1. Sao chép file `src/main/resources/db.properties.example` thành `src/main/resources/db.properties`.
2. Điền thông tin SQL Server trên máy cá nhân (`db.url`, `db.user`, `db.password`).
3. File `db.properties` đã được thêm vào `.gitignore` nên sẽ không bị đẩy lên GitLab.

### Bước 4: Build kiểm tra bằng Maven Wrapper
```bash
# Windows
.\mvnw.cmd clean package

# macOS / Linux
./mvnw clean package
```

> **Lưu ý hiện tại:** `src/main/webapp/index.jsp` đang redirect sang `/home`. Vì các Servlet chưa được cài đặt ở giai đoạn dựng khung, chạy trên Tomcat ngay lúc này sẽ trả về `404` cho tới khi bổ sung `HomeController`.

---

## 4. Quy ước làm việc với Git

- **Không bao giờ** commit các thư mục build (`target/`, `out/`, `build/`), thư mục IDE (`.idea/`, `.vscode/`) hoặc file cấu hình nhạy cảm (`db.properties`).
- **Không push trực tiếp** vào nhánh `main`.
- Khi làm tính năng mới, luôn tách nhánh từ nhánh tích hợp mới nhất:
  ```bash
  git checkout -b feature/<ten-chuc-nang>
  ```
- Sau khi hoàn thành, push nhánh riêng lên GitLab và tạo **Merge Request** để review trước khi merge.
