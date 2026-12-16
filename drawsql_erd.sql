-- DrawSQL visualization schema (MySQL dialect). Do not run against SQL Server.
-- Based on FreshMeat_full.sql plus PriceChangeLogs and final stock-request migrations.
-- Computed columns are shown as ordinary columns; CHECK constraints and partial indexes are omitted.
-- Composite foreign keys are represented by their primary ID relationship for ERD display.

CREATE TABLE `Roles` (
  `RoleCode` VARCHAR(20) NOT NULL,
  `RoleName` VARCHAR(50) NOT NULL,
  `Permissions` VARCHAR(300) NOT NULL,
  PRIMARY KEY (`RoleCode`),
  UNIQUE (`RoleName`)
);

CREATE TABLE `Stores` (
  `StoreId` INT NOT NULL AUTO_INCREMENT,
  `StoreCode` VARCHAR(10) NOT NULL,
  `StoreName` VARCHAR(120) NOT NULL,
  `Address` VARCHAR(250) NOT NULL,
  `Phone` VARCHAR(15) NOT NULL,
  `Status` VARCHAR(10) NOT NULL,
  `OpenTime` TIME NOT NULL,
  `CloseTime` TIME NOT NULL,
  `SameDayCutoff` TIME NOT NULL,
  `MinLeadMinutes` SMALLINT NOT NULL,
  `MaxAdvanceDays` TINYINT NOT NULL,
  `SlotCapacity` SMALLINT NOT NULL,
  `ServiceRadiusKm` DECIMAL(4,1) NOT NULL,
  `FreeShipFrom` DECIMAL(12,0) NOT NULL,
  `ReturnWindowHours` SMALLINT NOT NULL,
  `BankName` VARCHAR(60),
  `BankAccount` VARCHAR(30),
  `BankHolder` VARCHAR(120),
  `NotificationConfig` TEXT,
  PRIMARY KEY (`StoreId`),
  UNIQUE (`StoreCode`)
);

CREATE TABLE `DeliveryZones` (
  `ZoneId` INT NOT NULL AUTO_INCREMENT,
  `StoreId` INT NOT NULL,
  `ZoneCode` VARCHAR(10) NOT NULL,
  `ZoneName` VARCHAR(60) NOT NULL,
  `Fee` DECIMAL(12,0) NOT NULL,
  `EtaText` VARCHAR(30),
  `IsActive` TINYINT(1) NOT NULL,
  PRIMARY KEY (`ZoneId`),
  UNIQUE (`StoreId`, `ZoneCode`)
);

CREATE TABLE `StaffAccounts` (
  `StaffId` INT NOT NULL AUTO_INCREMENT,
  `StoreId` INT NOT NULL,
  `RoleCode` VARCHAR(20) NOT NULL,
  `FullName` VARCHAR(100) NOT NULL,
  `Phone` VARCHAR(11) NOT NULL,
  `Email` VARCHAR(120),
  `PasswordHash` VARBINARY(64) NOT NULL,
  `PasswordSalt` VARBINARY(16) NOT NULL,
  `MustChangePassword` TINYINT(1) NOT NULL,
  `Status` VARCHAR(10) NOT NULL,
  `FailedLoginCount` TINYINT NOT NULL,
  `LockedUntil` DATETIME,
  `LeftAt` DATE,
  `LeftReason` VARCHAR(200),
  `Vehicle` VARCHAR(60),
  `IsOnDuty` TINYINT(1) NOT NULL,
  `LastLoginAt` DATETIME,
  `CreatedAt` DATETIME NOT NULL,
  PRIMARY KEY (`StaffId`),
  UNIQUE (`Phone`)
);

CREATE TABLE `OtpCodes` (
  `OtpId` BIGINT NOT NULL AUTO_INCREMENT,
  `Phone` VARCHAR(11) NOT NULL,
  `CodeHash` VARBINARY(32) NOT NULL,
  `Attempts` TINYINT NOT NULL,
  `CreatedAt` DATETIME NOT NULL,
  `ExpiresAt` DATETIME NOT NULL,
  `ConsumedAt` DATETIME,
  PRIMARY KEY (`OtpId`)
);

CREATE TABLE `Notifications` (
  `NotificationId` BIGINT NOT NULL AUTO_INCREMENT,
  `RecipientId` INT NOT NULL,
  `Category` VARCHAR(20) NOT NULL,
  `Title` VARCHAR(150) NOT NULL,
  `Body` VARCHAR(400),
  `LinkUrl` VARCHAR(200),
  `IsRead` TINYINT(1) NOT NULL,
  `CreatedAt` DATETIME NOT NULL,
  PRIMARY KEY (`NotificationId`)
);

CREATE TABLE `Categories` (
  `CategoryId` INT NOT NULL AUTO_INCREMENT,
  `ParentId` INT,
  `CategoryCode` VARCHAR(20) NOT NULL,
  `CategoryName` VARCHAR(80) NOT NULL,
  `ImageUrl` VARCHAR(500),
  `SortOrder` SMALLINT NOT NULL,
  `IsActive` TINYINT(1) NOT NULL,
  PRIMARY KEY (`CategoryId`),
  UNIQUE (`CategoryCode`)
);

CREATE TABLE `StorageTypes` (
  `StorageTypeId` INT NOT NULL AUTO_INCREMENT,
  `TypeCode` VARCHAR(20) NOT NULL,
  `TypeName` VARCHAR(60) NOT NULL,
  `TempRange` VARCHAR(30),
  `ShelfLifeDays` SMALLINT NOT NULL,
  `Guide` VARCHAR(300),
  `Tier1Days` TINYINT,
  `Tier1Pct` TINYINT,
  `Tier2Days` TINYINT,
  `Tier2Pct` TINYINT,
  `IsActive` TINYINT(1) NOT NULL,
  PRIMARY KEY (`StorageTypeId`),
  UNIQUE (`TypeCode`),
  UNIQUE (`TypeName`)
);

CREATE TABLE `Products` (
  `ProductId` INT NOT NULL AUTO_INCREMENT,
  `Sku` VARCHAR(30) NOT NULL,
  `ProductName` VARCHAR(120) NOT NULL,
  `CategoryId` INT NOT NULL,
  `StorageTypeId` INT NOT NULL,
  `ProductType` VARCHAR(10) NOT NULL,
  `Unit` VARCHAR(10) NOT NULL,
  `BasePrice` DECIMAL(12,0) NOT NULL,
  `CostPrice` DECIMAL(12,0),
  `PackWeightGram` INT,
  `Serves` TINYINT,
  `PrepOptions` VARCHAR(200),
  `Origin` VARCHAR(120),
  `Description` VARCHAR(500),
  `ImageUrl` VARCHAR(300),
  `Status` VARCHAR(10) NOT NULL,
  `ClearanceMode` VARCHAR(10) NOT NULL,
  `ClrTier1Days` TINYINT,
  `ClrTier1Pct` TINYINT,
  `ClrTier2Days` TINYINT,
  `ClrTier2Pct` TINYINT,
  `CreatedAt` DATETIME NOT NULL,
  PRIMARY KEY (`ProductId`),
  UNIQUE (`Sku`),
  UNIQUE (`ProductId`, `ProductType`)
);

CREATE TABLE `ProductOptions` (
  `OptionId` INT NOT NULL AUTO_INCREMENT,
  `ProductId` INT NOT NULL,
  `Grams` INT NOT NULL,
  `OptionLabel` VARCHAR(20) NOT NULL,
  `Price` DECIMAL(12,0) NOT NULL,
  `IsActive` TINYINT(1) NOT NULL,
  PRIMARY KEY (`OptionId`),
  UNIQUE (`ProductId`, `Grams`),
  UNIQUE (`OptionId`, `ProductId`)
);

CREATE TABLE `ComboComponents` (
  `ComboId` INT NOT NULL,
  `ComponentId` INT NOT NULL,
  `Grams` INT,
  `Qty` SMALLINT,
  PRIMARY KEY (`ComboId`, `ComponentId`)
);

CREATE TABLE `PriceLists` (
  `PriceListId` INT NOT NULL AUTO_INCREMENT,
  `PriceListCode` VARCHAR(20) NOT NULL,
  `PriceListName` VARCHAR(100) NOT NULL,
  `Channel` VARCHAR(10) NOT NULL,
  `Status` VARCHAR(10) NOT NULL,
  `EffectiveFrom` DATE NOT NULL,
  `IsDefault` TINYINT(1) NOT NULL,
  PRIMARY KEY (`PriceListId`),
  UNIQUE (`PriceListCode`)
);

CREATE TABLE `PriceListItems` (
  `PriceListItemId` INT NOT NULL AUTO_INCREMENT,
  `PriceListId` INT NOT NULL,
  `ProductId` INT NOT NULL,
  `OptionId` INT,
  `Price` DECIMAL(12,0) NOT NULL,
  `ScheduledPrice` DECIMAL(12,0),
  `ScheduledFrom` DATE,
  `ScheduledReason` VARCHAR(100),
  `ScheduledBy` INT,
  PRIMARY KEY (`PriceListItemId`)
);

CREATE TABLE `StockBatches` (
  `BatchId` INT NOT NULL AUTO_INCREMENT,
  `BatchCode` VARCHAR(30),
  `ProductId` INT NOT NULL,
  `ReceivedAt` DATETIME NOT NULL,
  `ExpiryDate` DATE NOT NULL,
  `InitialQty` INT NOT NULL,
  `RemainingQty` INT NOT NULL,
  `DiscountDisabled` TINYINT(1) NOT NULL,
  `Status` VARCHAR(10) NOT NULL,
  `ReceivedBy` INT NOT NULL,
  `Note` VARCHAR(200),
  PRIMARY KEY (`BatchId`),
  UNIQUE (`BatchCode`)
);

CREATE TABLE `Customers` (
  `CustomerId` INT NOT NULL AUTO_INCREMENT,
  `FullName` VARCHAR(120) NOT NULL,
  `Phone` VARCHAR(11) NOT NULL,
  `Email` VARCHAR(120),
  `CustomerGroup` VARCHAR(10) NOT NULL,
  `Note` VARCHAR(300),
  `IsRegistered` TINYINT(1) NOT NULL,
  `JoinedAt` DATETIME NOT NULL,
  PRIMARY KEY (`CustomerId`),
  UNIQUE (`Phone`)
);

CREATE TABLE `CustomerAddresses` (
  `AddressId` INT NOT NULL AUTO_INCREMENT,
  `CustomerId` INT NOT NULL,
  `Label` VARCHAR(20) NOT NULL,
  `Receiver` VARCHAR(120) NOT NULL,
  `Phone` VARCHAR(11) NOT NULL,
  `Street` VARCHAR(200) NOT NULL,
  `ZoneId` INT NOT NULL,
  `DistanceKm` DECIMAL(4,1),
  `IsDefault` TINYINT(1) NOT NULL,
  PRIMARY KEY (`AddressId`)
);

CREATE TABLE `Promotions` (
  `PromotionId` INT NOT NULL AUTO_INCREMENT,
  `PromoCode` VARCHAR(30),
  `PromoName` VARCHAR(120) NOT NULL,
  `PromoType` VARCHAR(12) NOT NULL,
  `CouponCode` VARCHAR(12),
  `ValueType` VARCHAR(10) NOT NULL,
  `Value` DECIMAL(12,0) NOT NULL,
  `MaxDiscount` DECIMAL(12,0),
  `MinOrder` DECIMAL(12,0) NOT NULL,
  `ApplyCategoryId` INT,
  `RequiresCombo` TINYINT(1) NOT NULL,
  `Channels` VARCHAR(30) NOT NULL,
  `CustomerGroup` VARCHAR(10),
  `StartAt` DATETIME NOT NULL,
  `EndAt` DATETIME NOT NULL,
  `UsageLimit` INT,
  `PerCustomerLimit` INT,
  `UsedCount` INT NOT NULL,
  `StackRule` VARCHAR(10) NOT NULL,
  `Priority` TINYINT NOT NULL,
  `Status` VARCHAR(10) NOT NULL,
  `EndedReason` VARCHAR(200),
  `CreatedBy` INT NOT NULL,
  `CreatedAt` DATETIME NOT NULL,
  PRIMARY KEY (`PromotionId`),
  UNIQUE (`PromoCode`)
);

CREATE TABLE `Orders` (
  `OrderId` INT NOT NULL AUTO_INCREMENT,
  `OrderCode` VARCHAR(20) NOT NULL,
  `StoreId` INT NOT NULL,
  `Channel` VARCHAR(10) NOT NULL,
  `CustomerId` INT,
  `ReceiverName` VARCHAR(120) NOT NULL,
  `ReceiverPhone` VARCHAR(11) NOT NULL,
  `Fulfillment` VARCHAR(10) NOT NULL,
  `AddressText` VARCHAR(250),
  `ZoneId` INT,
  `DistanceKm` DECIMAL(4,1),
  `SlotDate` DATE NOT NULL,
  `SlotStart` TIME NOT NULL,
  `SlotEnd` TIME NOT NULL,
  `Status` VARCHAR(12) NOT NULL,
  `PaymentMethod` VARCHAR(10) NOT NULL,
  `PaymentStatus` VARCHAR(15) NOT NULL,
  `DeliveryStatus` VARCHAR(12) NOT NULL,
  `Subtotal` DECIMAL(12,0) NOT NULL,
  `ShippingFee` DECIMAL(12,0) NOT NULL,
  `Discount` DECIMAL(12,0) NOT NULL,
  `Total` DECIMAL(12,0),
  `PaidAmount` DECIMAL(12,0) NOT NULL,
  `RefundedAmount` DECIMAL(12,0) NOT NULL,
  `PromotionId` INT,
  `CustomerNote` VARCHAR(300),
  `PackingNote` VARCHAR(300),
  `CreatedBy` INT,
  `ConfirmedBy` INT,
  `ShipperId` INT,
  `CodHandoverId` INT,
  `CreatedAt` DATETIME NOT NULL,
  `ConfirmedAt` DATETIME,
  `ReadyAt` DATETIME,
  `CompletedAt` DATETIME,
  `CancelledAt` DATETIME,
  `CancelReason` VARCHAR(200),
  `CancelledBy` VARCHAR(120),
  `RowVer` BINARY(8),
  PRIMARY KEY (`OrderId`),
  UNIQUE (`OrderCode`)
);

CREATE TABLE `OrderItems` (
  `OrderItemId` INT NOT NULL AUTO_INCREMENT,
  `OrderId` INT NOT NULL,
  `LineNum` SMALLINT NOT NULL,
  `ProductId` INT NOT NULL,
  `OptionId` INT,
  `PrepNote` VARCHAR(60),
  `Quantity` SMALLINT NOT NULL,
  `UnitPrice` DECIMAL(12,0) NOT NULL,
  `DealPct` TINYINT,
  `LineTotal` DECIMAL(12,0),
  `IsPicked` TINYINT(1) NOT NULL,
  `IsRemoved` TINYINT(1) NOT NULL,
  PRIMARY KEY (`OrderItemId`),
  UNIQUE (`OrderId`, `LineNum`)
);

CREATE TABLE `StockMovements` (
  `MovementId` BIGINT NOT NULL AUTO_INCREMENT,
  `ProductId` INT NOT NULL,
  `BatchId` INT,
  `OrderItemId` INT,
  `MoveType` VARCHAR(10) NOT NULL,
  `Quantity` INT NOT NULL,
  `Reason` VARCHAR(200),
  `CreatedBy` INT,
  `CreatedAt` DATETIME NOT NULL,
  PRIMARY KEY (`MovementId`)
);

CREATE TABLE `CodHandovers` (
  `HandoverId` INT NOT NULL AUTO_INCREMENT,
  `HandoverCode` VARCHAR(30),
  `ShipperId` INT NOT NULL,
  `ExpectedAmount` DECIMAL(12,0) NOT NULL,
  `ReceivedAmount` DECIMAL(12,0),
  `DiffReason` VARCHAR(200),
  `Status` VARCHAR(10) NOT NULL,
  `ReceivedBy` INT,
  `CreatedAt` DATETIME NOT NULL,
  `ConfirmedAt` DATETIME,
  PRIMARY KEY (`HandoverId`),
  UNIQUE (`HandoverCode`)
);

CREATE TABLE `DeliveryAttempts` (
  `AttemptId` INT NOT NULL AUTO_INCREMENT,
  `OrderId` INT NOT NULL,
  `AttemptNo` TINYINT NOT NULL,
  `ShipperId` INT NOT NULL,
  `AssignedBy` INT NOT NULL,
  `AssignedAt` DATETIME NOT NULL,
  `PickedAt` DATETIME,
  `StartedAt` DATETIME,
  `FinishedAt` DATETIME,
  `Result` VARCHAR(12) NOT NULL,
  `FailReason` VARCHAR(200),
  `ProofPhotoUrl` VARCHAR(300),
  `CodMethod` VARCHAR(10),
  `CodAmount` DECIMAL(12,0) NOT NULL,
  PRIMARY KEY (`AttemptId`),
  UNIQUE (`OrderId`, `AttemptNo`)
);

CREATE TABLE `Payments` (
  `PaymentId` INT NOT NULL AUTO_INCREMENT,
  `TxnCode` VARCHAR(30),
  `Kind` VARCHAR(12) NOT NULL,
  `OrderId` INT,
  `HandoverId` INT,
  `Method` VARCHAR(10) NOT NULL,
  `Amount` DECIMAL(12,0) NOT NULL,
  `Status` VARCHAR(10) NOT NULL,
  `GatewayRef` VARCHAR(40),
  `DuplicateCount` SMALLINT NOT NULL,
  `ErrorMessage` VARCHAR(200),
  `CreatedAt` DATETIME NOT NULL,
  `ExpiresAt` DATETIME,
  `QrPayload` TEXT,
  PRIMARY KEY (`PaymentId`),
  UNIQUE (`TxnCode`)
);

CREATE TABLE `Refunds` (
  `RefundId` INT NOT NULL AUTO_INCREMENT,
  `RefundCode` VARCHAR(30),
  `OrderId` INT NOT NULL,
  `PaymentId` INT NOT NULL,
  `RefundType` VARCHAR(10) NOT NULL,
  `Amount` DECIMAL(12,0) NOT NULL,
  `Method` VARCHAR(10) NOT NULL,
  `Reason` VARCHAR(60) NOT NULL,
  `Note` VARCHAR(300),
  `Status` VARCHAR(10) NOT NULL,
  `RequestedBy` INT NOT NULL,
  `RequestedAt` DATETIME NOT NULL,
  `DecidedBy` INT,
  `DecidedAt` DATETIME,
  `RejectReason` VARCHAR(200),
  `GatewayRef` VARCHAR(40),
  PRIMARY KEY (`RefundId`),
  UNIQUE (`RefundCode`)
);

CREATE TABLE `PriceChangeLogs` (
  `PriceChangeLogId` BIGINT NOT NULL AUTO_INCREMENT,
  `PriceListId` INT NOT NULL,
  `PriceListItemId` INT,
  `OldPrice` DECIMAL(12,0) NOT NULL,
  `NewPrice` DECIMAL(12,0) NOT NULL,
  `Reason` VARCHAR(100) NOT NULL,
  `ChangedBy` INT,
  `ChangedAt` DATETIME NOT NULL,
  PRIMARY KEY (`PriceChangeLogId`)
);

CREATE TABLE `StockRequests` (
  `RequestId` INT NOT NULL AUTO_INCREMENT,
  `RequestCode` VARCHAR(30),
  `Note` VARCHAR(200),
  `Status` VARCHAR(12) NOT NULL,
  `RequestedBy` INT NOT NULL,
  `RequestedAt` DATETIME NOT NULL,
  `ReviewedBy` INT,
  `ReviewedAt` DATETIME,
  `RejectReason` VARCHAR(200),
  `RequestType` VARCHAR(10) NOT NULL,
  `SupplierName` VARCHAR(120),
  PRIMARY KEY (`RequestId`)
);

CREATE TABLE `StockRequestItems` (
  `RequestItemId` INT NOT NULL AUTO_INCREMENT,
  `RequestId` INT NOT NULL,
  `LineNum` SMALLINT NOT NULL,
  `ProductId` INT NOT NULL,
  `Qty` INT NOT NULL,
  `ExpiryDate` DATE,
  `BatchId` INT,
  `CurrentQtySnapshot` INT,
  `Reason` VARCHAR(100),
  PRIMARY KEY (`RequestItemId`),
  UNIQUE (`RequestId`, `LineNum`)
);

ALTER TABLE `DeliveryZones` ADD FOREIGN KEY (`StoreId`) REFERENCES `Stores` (`StoreId`);
ALTER TABLE `StaffAccounts` ADD FOREIGN KEY (`StoreId`) REFERENCES `Stores` (`StoreId`);
ALTER TABLE `StaffAccounts` ADD FOREIGN KEY (`RoleCode`) REFERENCES `Roles` (`RoleCode`);
ALTER TABLE `Notifications` ADD FOREIGN KEY (`RecipientId`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `Categories` ADD FOREIGN KEY (`ParentId`) REFERENCES `Categories` (`CategoryId`);
ALTER TABLE `Products` ADD FOREIGN KEY (`CategoryId`) REFERENCES `Categories` (`CategoryId`);
ALTER TABLE `Products` ADD FOREIGN KEY (`StorageTypeId`) REFERENCES `StorageTypes` (`StorageTypeId`);
ALTER TABLE `ProductOptions` ADD FOREIGN KEY (`ProductId`) REFERENCES `Products` (`ProductId`);
ALTER TABLE `ComboComponents` ADD FOREIGN KEY (`ComponentId`) REFERENCES `Products` (`ProductId`);
ALTER TABLE `ComboComponents` ADD FOREIGN KEY (`ComboId`) REFERENCES `Products` (`ProductId`);
ALTER TABLE `PriceListItems` ADD FOREIGN KEY (`PriceListId`) REFERENCES `PriceLists` (`PriceListId`);
ALTER TABLE `PriceListItems` ADD FOREIGN KEY (`ProductId`) REFERENCES `Products` (`ProductId`);
ALTER TABLE `PriceListItems` ADD FOREIGN KEY (`ScheduledBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `PriceListItems` ADD FOREIGN KEY (`OptionId`) REFERENCES `ProductOptions` (`OptionId`);
ALTER TABLE `StockBatches` ADD FOREIGN KEY (`ProductId`) REFERENCES `Products` (`ProductId`);
ALTER TABLE `StockBatches` ADD FOREIGN KEY (`ReceivedBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `CustomerAddresses` ADD FOREIGN KEY (`CustomerId`) REFERENCES `Customers` (`CustomerId`);
ALTER TABLE `CustomerAddresses` ADD FOREIGN KEY (`ZoneId`) REFERENCES `DeliveryZones` (`ZoneId`);
ALTER TABLE `Promotions` ADD FOREIGN KEY (`ApplyCategoryId`) REFERENCES `Categories` (`CategoryId`);
ALTER TABLE `Promotions` ADD FOREIGN KEY (`CreatedBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `Orders` ADD FOREIGN KEY (`StoreId`) REFERENCES `Stores` (`StoreId`);
ALTER TABLE `Orders` ADD FOREIGN KEY (`CustomerId`) REFERENCES `Customers` (`CustomerId`);
ALTER TABLE `Orders` ADD FOREIGN KEY (`ZoneId`) REFERENCES `DeliveryZones` (`ZoneId`);
ALTER TABLE `Orders` ADD FOREIGN KEY (`PromotionId`) REFERENCES `Promotions` (`PromotionId`);
ALTER TABLE `Orders` ADD FOREIGN KEY (`CreatedBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `Orders` ADD FOREIGN KEY (`ConfirmedBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `Orders` ADD FOREIGN KEY (`ShipperId`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `OrderItems` ADD FOREIGN KEY (`OrderId`) REFERENCES `Orders` (`OrderId`);
ALTER TABLE `OrderItems` ADD FOREIGN KEY (`ProductId`) REFERENCES `Products` (`ProductId`);
ALTER TABLE `OrderItems` ADD FOREIGN KEY (`OptionId`) REFERENCES `ProductOptions` (`OptionId`);
ALTER TABLE `StockMovements` ADD FOREIGN KEY (`ProductId`) REFERENCES `Products` (`ProductId`);
ALTER TABLE `StockMovements` ADD FOREIGN KEY (`BatchId`) REFERENCES `StockBatches` (`BatchId`);
ALTER TABLE `StockMovements` ADD FOREIGN KEY (`OrderItemId`) REFERENCES `OrderItems` (`OrderItemId`);
ALTER TABLE `StockMovements` ADD FOREIGN KEY (`CreatedBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `CodHandovers` ADD FOREIGN KEY (`ShipperId`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `CodHandovers` ADD FOREIGN KEY (`ReceivedBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `DeliveryAttempts` ADD FOREIGN KEY (`OrderId`) REFERENCES `Orders` (`OrderId`);
ALTER TABLE `DeliveryAttempts` ADD FOREIGN KEY (`ShipperId`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `DeliveryAttempts` ADD FOREIGN KEY (`AssignedBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `Payments` ADD FOREIGN KEY (`OrderId`) REFERENCES `Orders` (`OrderId`);
ALTER TABLE `Payments` ADD FOREIGN KEY (`HandoverId`) REFERENCES `CodHandovers` (`HandoverId`);
ALTER TABLE `Refunds` ADD FOREIGN KEY (`OrderId`) REFERENCES `Orders` (`OrderId`);
ALTER TABLE `Refunds` ADD FOREIGN KEY (`PaymentId`) REFERENCES `Payments` (`PaymentId`);
ALTER TABLE `Refunds` ADD FOREIGN KEY (`RequestedBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `Refunds` ADD FOREIGN KEY (`DecidedBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `PriceChangeLogs` ADD FOREIGN KEY (`PriceListId`) REFERENCES `PriceLists` (`PriceListId`);
ALTER TABLE `PriceChangeLogs` ADD FOREIGN KEY (`PriceListItemId`) REFERENCES `PriceListItems` (`PriceListItemId`);
ALTER TABLE `PriceChangeLogs` ADD FOREIGN KEY (`ChangedBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `StockRequests` ADD FOREIGN KEY (`RequestedBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `StockRequests` ADD FOREIGN KEY (`ReviewedBy`) REFERENCES `StaffAccounts` (`StaffId`);
ALTER TABLE `StockRequestItems` ADD FOREIGN KEY (`RequestId`) REFERENCES `StockRequests` (`RequestId`);
ALTER TABLE `StockRequestItems` ADD FOREIGN KEY (`ProductId`) REFERENCES `Products` (`ProductId`);
ALTER TABLE `StockRequestItems` ADD FOREIGN KEY (`BatchId`) REFERENCES `StockBatches` (`BatchId`);
ALTER TABLE `Orders` ADD FOREIGN KEY (`CodHandoverId`) REFERENCES `CodHandovers` (`HandoverId`);
