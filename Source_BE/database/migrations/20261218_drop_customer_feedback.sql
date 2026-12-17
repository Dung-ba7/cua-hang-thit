-- Chỉ chạy sau khi ngừng sử dụng phản ánh. Xóa dữ liệu phản ánh, không xóa bản ghi hoàn tiền.
IF OBJECT_ID(N'dbo.FK_Refunds_Feedback', N'F') IS NOT NULL
    ALTER TABLE dbo.Refunds DROP CONSTRAINT FK_Refunds_Feedback;

IF COL_LENGTH(N'dbo.Refunds', N'FeedbackId') IS NOT NULL
    ALTER TABLE dbo.Refunds DROP COLUMN FeedbackId;

DROP TABLE IF EXISTS dbo.Feedbacks;
