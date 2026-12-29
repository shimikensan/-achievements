# Hướng dẫn cài đặt và triển khai — Gương sáng Kỹ thuật Bảo vệ

## 1. Kiến trúc hệ thống & Dự án Firebase riêng biệt
Ứng dụng sử dụng một Firebase Project tách biệt hoàn toàn:
- **Project ID (môi trường hiện tại)**: `arctic-gizmo-vrrhs`
- **Firestore Database ID**: `ai-studio-7d871866-9dd2-4660-93d3-88b22bb2e265`
- **Các collection**: `users`, `invites`, `departments`, `personnel`, `kpiCriteria`, `monthlyEvaluations`, `systemSettings`, `auditLogs`.
- Không sử dụng Firebase Admin SDK hoặc Service Account Secret trên frontend.

## 2. Tạo Firebase Project riêng (khi triển khai độc lập cho đơn vị)
1. Truy cập [Firebase Console](https://console.firebase.google.com/) → **Add project** → đặt tên riêng, ví dụ: `guong-sang-ktbv`.
2. Vào **Project settings** → **Your apps** → chọn biểu tượng Web (`</>`) để đăng ký ứng dụng.
3. Sao chép các thông số `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId` vào tệp `.env` theo mẫu `.env.example` (tuyệt đối không commit `.env` lên Git).
4. **Authentication**: Vào **Build → Authentication → Sign-in method** và bật **Google** (hoặc bật thêm **Email/Password** nếu đơn vị muốn cấp tài khoản email riêng).
5. **Cloud Firestore**: Vào **Build → Firestore Database → Create database**, chọn region gần Việt Nam (ví dụ: `asia-southeast1` – Singapore), bắt đầu ở chế độ **Production mode**.
6. **Firebase Storage**: Vào **Build → Storage → Get started** để lưu ảnh chân dung cán bộ (`portraits/`) và ảnh minh chứng thành tích (`evidence/`).

## 3. Triển khai Security Rules & Chỉ mục (Indexes)
Cài đặt Firebase CLI và triển khai:
```bash
npm install -g firebase-tools
firebase login
firebase init # chọn Firestore, Storage, Hosting; không ghi đè các file rules đã có
firebase deploy --only firestore:rules,firestore:indexes,storage
```

## 4. Khởi tạo tài khoản ADMIN đầu tiên an toàn
- Hệ thống **không** cho phép người dùng tự đăng ký quyền quản trị công khai.
- Trong `firestore.rules`, email quản trị gốc (`isBootstrappedAdmin()`) được cố định là `buocngoat2020@gmail.com` với điều kiện bắt buộc `request.auth.token.email_verified == true`.
- Khi chuyển giao cho đơn vị, hãy thay email này trong `firestore.rules` và `src/lib/firebase.ts` bằng email Google Workspace chính thức của người phụ trách quản trị, sau đó triển khai lại rules.
- Sau khi ADMIN gốc đăng nhập lần đầu, hệ thống tự tạo bản ghi `users/{uid}` với `role: 'admin'`, `status: 'active'`.

## 5. Cấp tài khoản DATA_ENTRY (Người nhập liệu)
1. Đăng nhập `/admin` bằng tài khoản ADMIN.
2. Vào mục **Quản lý tài khoản** → **Thêm tài khoản ủy quyền**.
3. Nhập Họ tên, Email Google công vụ của cán bộ phụ trách nhập liệu, chọn vai trò `Người nhập liệu (DATA_ENTRY)` và trạng thái `Hoạt động`.
4. Cán bộ được ủy quyền chỉ cần nhấn **Đăng nhập quản trị** bằng đúng email Google đó. Firestore Security Rules sẽ kiểm tra bản ghi `invites/{emailKey}` để gán đúng vai trò và ngăn tuyệt đối việc tự nâng quyền.

## 6. Triển khai ứng dụng lên Hosting
### Firebase Hosting
```bash
npm run build
firebase deploy --only hosting
```
### Vercel
1. Kết nối repository Git với Vercel.
2. Thiết lập Build Command: `npm run build`, Output Directory: `dist`.
3. Khai báo toàn bộ biến môi trường từ `.env.example` trong mục **Environment Variables**.
4. Thêm tên miền Vercel vào **Firebase Console → Authentication → Settings → Authorized domains**.
