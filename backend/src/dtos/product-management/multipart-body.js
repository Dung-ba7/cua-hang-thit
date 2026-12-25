// Đọc thân yêu cầu multipart/form-data bằng API có sẵn của Node, không dùng thư viện ngoài.
// Toàn bộ thân yêu cầu được giữ trong bộ nhớ nên nơi gọi phải giới hạn kích thước trước khi đọc.

export function readMultipart(body, contentType) {
  return new Response(body, { headers: { 'content-type': contentType } }).formData();
}
