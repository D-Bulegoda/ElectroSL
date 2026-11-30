CREATE TABLE IF NOT EXISTS `__EFMigrationsHistory` (
    `MigrationId` varchar(150) CHARACTER SET utf8mb4 NOT NULL,
    `ProductVersion` varchar(32) CHARACTER SET utf8mb4 NOT NULL,
    CONSTRAINT `PK___EFMigrationsHistory` PRIMARY KEY (`MigrationId`)
) CHARACTER SET=utf8mb4;

START TRANSACTION;

ALTER DATABASE CHARACTER SET utf8mb4;

CREATE TABLE `ElectricianProfiles` (
    `ProfileId` int NOT NULL AUTO_INCREMENT,
    `UserId` int NOT NULL,
    `NvqCertificateUrl` longtext CHARACTER SET utf8mb4 NOT NULL,
    `Specialization` longtext CHARACTER SET utf8mb4 NOT NULL,
    `IsApprovedByAdmin` tinyint(1) NOT NULL,
    `IsOnline` tinyint(1) NOT NULL,
    `CurrentLat` double NOT NULL,
    `CurrentLng` double NOT NULL,
    `AppWalletBalance` decimal(65,30) NOT NULL,
    CONSTRAINT `PK_ElectricianProfiles` PRIMARY KEY (`ProfileId`)
) CHARACTER SET=utf8mb4;

CREATE TABLE `EquipmentCatalog` (
    `ItemId` int NOT NULL AUTO_INCREMENT,
    `Category` longtext CHARACTER SET utf8mb4 NOT NULL,
    `BrandName` longtext CHARACTER SET utf8mb4 NOT NULL,
    `Specification` longtext CHARACTER SET utf8mb4 NOT NULL,
    `StandardMarketPrice` decimal(65,30) NOT NULL,
    `LastUpdated` datetime(6) NOT NULL,
    CONSTRAINT `PK_EquipmentCatalog` PRIMARY KEY (`ItemId`)
) CHARACTER SET=utf8mb4;

CREATE TABLE `JobBids` (
    `BidId` int NOT NULL AUTO_INCREMENT,
    `JobId` int NOT NULL,
    `ElectricianId` int NOT NULL,
    `EstimatedAmount` decimal(65,30) NOT NULL,
    `Remarks` longtext CHARACTER SET utf8mb4 NOT NULL,
    `SubmittedAt` datetime(6) NOT NULL,
    CONSTRAINT `PK_JobBids` PRIMARY KEY (`BidId`)
) CHARACTER SET=utf8mb4;

CREATE TABLE `Jobs` (
    `JobId` int NOT NULL AUTO_INCREMENT,
    `CustomerId` int NOT NULL,
    `ElectricianId` int NULL,
    `JobType` longtext CHARACTER SET utf8mb4 NOT NULL,
    `Description` longtext CHARACTER SET utf8mb4 NOT NULL,
    `VoiceNoteUrl` longtext CHARACTER SET utf8mb4 NOT NULL,
    `LocationLat` double NOT NULL,
    `LocationLng` double NOT NULL,
    `Status` longtext CHARACTER SET utf8mb4 NOT NULL,
    `StartOTP` longtext CHARACTER SET utf8mb4 NOT NULL,
    `FinalApprovalOTP` longtext CHARACTER SET utf8mb4 NOT NULL,
    `CreatedAt` datetime(6) NOT NULL,
    `IsEmergency` tinyint(1) NOT NULL,
    CONSTRAINT `PK_Jobs` PRIMARY KEY (`JobId`)
) CHARACTER SET=utf8mb4;

CREATE TABLE `JobUsedEquipments` (
    `Id` int NOT NULL AUTO_INCREMENT,
    `JobId` int NOT NULL,
    `ItemName` longtext CHARACTER SET utf8mb4 NOT NULL,
    `ClaimedPrice` decimal(65,30) NOT NULL,
    `Quantity` int NOT NULL,
    `VariancePercentage` decimal(65,30) NOT NULL,
    `ReceiptImageUrl` longtext CHARACTER SET utf8mb4 NOT NULL,
    CONSTRAINT `PK_JobUsedEquipments` PRIMARY KEY (`Id`)
) CHARACTER SET=utf8mb4;

CREATE TABLE `PaymentTransactions` (
    `TransactionId` int NOT NULL AUTO_INCREMENT,
    `JobId` int NOT NULL,
    `PaymentMethod` longtext CHARACTER SET utf8mb4 NOT NULL,
    `TotalAmount` decimal(65,30) NOT NULL,
    `PlatformCommission` decimal(65,30) NOT NULL,
    `ElectricianEarning` decimal(65,30) NOT NULL,
    `ProcessedAt` datetime(6) NOT NULL,
    CONSTRAINT `PK_PaymentTransactions` PRIMARY KEY (`TransactionId`)
) CHARACTER SET=utf8mb4;

CREATE TABLE `Reviews` (
    `ReviewId` int NOT NULL AUTO_INCREMENT,
    `JobId` int NOT NULL,
    `ElectricianId` int NOT NULL,
    `Rating` decimal(65,30) NOT NULL,
    `Comment` longtext CHARACTER SET utf8mb4 NOT NULL,
    CONSTRAINT `PK_Reviews` PRIMARY KEY (`ReviewId`)
) CHARACTER SET=utf8mb4;

CREATE TABLE `SimulatorResults` (
    `Id` int NOT NULL AUTO_INCREMENT,
    `ElectricianId` int NOT NULL,
    `TotalScore` int NOT NULL,
    `TimeTakenSeconds` int NOT NULL,
    `SafetyMistakesCount` int NOT NULL,
    `IsPassed` tinyint(1) NOT NULL,
    `AttemptDate` datetime(6) NOT NULL,
    CONSTRAINT `PK_SimulatorResults` PRIMARY KEY (`Id`)
) CHARACTER SET=utf8mb4;

CREATE TABLE `Users` (
    `UserId` int NOT NULL AUTO_INCREMENT,
    `Name` longtext CHARACTER SET utf8mb4 NOT NULL,
    `Email` longtext CHARACTER SET utf8mb4 NOT NULL,
    `PasswordHash` longtext CHARACTER SET utf8mb4 NOT NULL,
    `Role` longtext CHARACTER SET utf8mb4 NOT NULL,
    `CreatedAt` datetime(6) NOT NULL,
    CONSTRAINT `PK_Users` PRIMARY KEY (`UserId`)
) CHARACTER SET=utf8mb4;

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261104180844_InitialCreate', '8.0.10');

COMMIT;

START TRANSACTION;

ALTER TABLE `Users` MODIFY COLUMN `Role` varchar(30) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `Users` MODIFY COLUMN `Name` varchar(100) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `Users` MODIFY COLUMN `Email` varchar(150) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `Users` ADD `IsPhoneVerified` tinyint(1) NOT NULL DEFAULT FALSE;

ALTER TABLE `Users` ADD `OtpCodeHash` varchar(256) CHARACTER SET utf8mb4 NULL;

ALTER TABLE `Users` ADD `OtpExpiryUtc` datetime(6) NULL;

ALTER TABLE `Users` ADD `Phone` varchar(20) CHARACTER SET utf8mb4 NOT NULL DEFAULT '';

ALTER TABLE `Reviews` MODIFY COLUMN `Rating` decimal(3,2) NOT NULL;

ALTER TABLE `PaymentTransactions` MODIFY COLUMN `TotalAmount` decimal(18,2) NOT NULL;

ALTER TABLE `PaymentTransactions` MODIFY COLUMN `PlatformCommission` decimal(18,2) NOT NULL;

ALTER TABLE `PaymentTransactions` MODIFY COLUMN `PaymentMethod` varchar(20) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `PaymentTransactions` MODIFY COLUMN `ElectricianEarning` decimal(18,2) NOT NULL;

ALTER TABLE `JobUsedEquipments` MODIFY COLUMN `VariancePercentage` decimal(5,2) NOT NULL;

ALTER TABLE `JobUsedEquipments` MODIFY COLUMN `ItemName` varchar(150) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `JobUsedEquipments` MODIFY COLUMN `ClaimedPrice` decimal(18,2) NOT NULL;

ALTER TABLE `JobUsedEquipments` ADD `CatalogItemId` int NULL;

ALTER TABLE `Jobs` MODIFY COLUMN `Status` varchar(30) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `Jobs` MODIFY COLUMN `StartOTP` varchar(10) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `Jobs` MODIFY COLUMN `JobType` varchar(50) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `Jobs` MODIFY COLUMN `FinalApprovalOTP` varchar(10) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `JobBids` MODIFY COLUMN `EstimatedAmount` decimal(18,2) NOT NULL;

ALTER TABLE `EquipmentCatalog` MODIFY COLUMN `StandardMarketPrice` decimal(18,2) NOT NULL;

ALTER TABLE `EquipmentCatalog` MODIFY COLUMN `Specification` varchar(255) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `EquipmentCatalog` MODIFY COLUMN `Category` varchar(100) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `EquipmentCatalog` MODIFY COLUMN `BrandName` varchar(100) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `ElectricianProfiles` MODIFY COLUMN `Specialization` varchar(100) CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `ElectricianProfiles` MODIFY COLUMN `AppWalletBalance` decimal(18,2) NOT NULL;

ALTER TABLE `ElectricianProfiles` ADD `NicDocumentUrl` varchar(500) CHARACTER SET utf8mb4 NOT NULL DEFAULT '';

ALTER TABLE `ElectricianProfiles` ADD `RejectionReason` longtext CHARACTER SET utf8mb4 NULL;

ALTER TABLE `ElectricianProfiles` ADD `ReviewedAt` datetime(6) NULL;

ALTER TABLE `ElectricianProfiles` ADD `ReviewedByAdminId` int NULL;

ALTER TABLE `ElectricianProfiles` ADD `VerificationStatus` varchar(50) CHARACTER SET utf8mb4 NOT NULL DEFAULT 'Pending';

CREATE UNIQUE INDEX `IX_Users_Email` ON `Users` (`Email`);

CREATE INDEX `IX_SimulatorResults_ElectricianId` ON `SimulatorResults` (`ElectricianId`);

CREATE INDEX `IX_Reviews_ElectricianId` ON `Reviews` (`ElectricianId`);

CREATE UNIQUE INDEX `IX_Reviews_JobId` ON `Reviews` (`JobId`);

CREATE UNIQUE INDEX `IX_PaymentTransactions_JobId` ON `PaymentTransactions` (`JobId`);

CREATE INDEX `IX_JobUsedEquipments_CatalogItemId` ON `JobUsedEquipments` (`CatalogItemId`);

CREATE INDEX `IX_JobUsedEquipments_JobId` ON `JobUsedEquipments` (`JobId`);

CREATE INDEX `IX_Jobs_CustomerId` ON `Jobs` (`CustomerId`);

CREATE INDEX `IX_Jobs_ElectricianId` ON `Jobs` (`ElectricianId`);

CREATE INDEX `IX_JobBids_ElectricianId` ON `JobBids` (`ElectricianId`);

CREATE INDEX `IX_JobBids_JobId` ON `JobBids` (`JobId`);

CREATE UNIQUE INDEX `IX_ElectricianProfiles_UserId` ON `ElectricianProfiles` (`UserId`);

ALTER TABLE `ElectricianProfiles` ADD CONSTRAINT `FK_ElectricianProfiles_Users_UserId` FOREIGN KEY (`UserId`) REFERENCES `Users` (`UserId`) ON DELETE CASCADE;

ALTER TABLE `JobBids` ADD CONSTRAINT `FK_JobBids_Jobs_JobId` FOREIGN KEY (`JobId`) REFERENCES `Jobs` (`JobId`) ON DELETE CASCADE;

ALTER TABLE `JobBids` ADD CONSTRAINT `FK_JobBids_Users_ElectricianId` FOREIGN KEY (`ElectricianId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT;

ALTER TABLE `Jobs` ADD CONSTRAINT `FK_Jobs_Users_CustomerId` FOREIGN KEY (`CustomerId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT;

ALTER TABLE `Jobs` ADD CONSTRAINT `FK_Jobs_Users_ElectricianId` FOREIGN KEY (`ElectricianId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT;

ALTER TABLE `JobUsedEquipments` ADD CONSTRAINT `FK_JobUsedEquipments_EquipmentCatalog_CatalogItemId` FOREIGN KEY (`CatalogItemId`) REFERENCES `EquipmentCatalog` (`ItemId`) ON DELETE RESTRICT;

ALTER TABLE `JobUsedEquipments` ADD CONSTRAINT `FK_JobUsedEquipments_Jobs_JobId` FOREIGN KEY (`JobId`) REFERENCES `Jobs` (`JobId`) ON DELETE RESTRICT;

ALTER TABLE `PaymentTransactions` ADD CONSTRAINT `FK_PaymentTransactions_Jobs_JobId` FOREIGN KEY (`JobId`) REFERENCES `Jobs` (`JobId`) ON DELETE RESTRICT;

ALTER TABLE `Reviews` ADD CONSTRAINT `FK_Reviews_Jobs_JobId` FOREIGN KEY (`JobId`) REFERENCES `Jobs` (`JobId`) ON DELETE RESTRICT;

ALTER TABLE `Reviews` ADD CONSTRAINT `FK_Reviews_Users_ElectricianId` FOREIGN KEY (`ElectricianId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT;

ALTER TABLE `SimulatorResults` ADD CONSTRAINT `FK_SimulatorResults_Users_ElectricianId` FOREIGN KEY (`ElectricianId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT;

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261115193707_AddDatabaseRelationshipsAndVerificationFields', '8.0.10');

COMMIT;

START TRANSACTION;

ALTER TABLE `SimulatorResults` ADD `CorrectConnections` int NOT NULL DEFAULT 0;

ALTER TABLE `SimulatorResults` ADD `TaskConfigurationJson` longtext CHARACTER SET utf8mb4 NOT NULL;

ALTER TABLE `SimulatorResults` ADD `TaskIds` longtext CHARACTER SET utf8mb4 NOT NULL;

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261118132422_AddSimulatorConfigurationFields', '8.0.10');

COMMIT;

START TRANSACTION;

ALTER TABLE `PaymentTransactions` RENAME COLUMN `ProcessedAt` TO `CreatedAtUtc`;

CREATE TABLE `Notifications` (
    `NotificationId` int NOT NULL AUTO_INCREMENT,
    `UserId` int NOT NULL,
    `Title` varchar(150) CHARACTER SET utf8mb4 NOT NULL,
    `Message` longtext CHARACTER SET utf8mb4 NOT NULL,
    `Type` varchar(50) CHARACTER SET utf8mb4 NOT NULL,
    `RelatedJobId` int NULL,
    `IsRead` tinyint(1) NOT NULL,
    `CreatedAt` datetime(6) NOT NULL,
    CONSTRAINT `PK_Notifications` PRIMARY KEY (`NotificationId`),
    CONSTRAINT `FK_Notifications_Users_UserId` FOREIGN KEY (`UserId`) REFERENCES `Users` (`UserId`) ON DELETE CASCADE
) CHARACTER SET=utf8mb4;

CREATE INDEX `IX_Notifications_UserId` ON `Notifications` (`UserId`);

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261118203028_AddNotificationsTable', '8.0.10');

COMMIT;

START TRANSACTION;

CREATE TABLE `TechnicianAuditLogs` (
    `Id` int NOT NULL AUTO_INCREMENT,
    `ElectricianProfileId` int NOT NULL,
    `AdminId` int NOT NULL,
    `Action` varchar(50) CHARACTER SET utf8mb4 NOT NULL,
    `PreviousStatus` varchar(50) CHARACTER SET utf8mb4 NOT NULL,
    `NewStatus` varchar(50) CHARACTER SET utf8mb4 NOT NULL,
    `Reason` varchar(1000) CHARACTER SET utf8mb4 NULL,
    `TimestampUtc` datetime(6) NOT NULL,
    CONSTRAINT `PK_TechnicianAuditLogs` PRIMARY KEY (`Id`),
    CONSTRAINT `FK_TechnicianAuditLogs_ElectricianProfiles_ElectricianProfileId` FOREIGN KEY (`ElectricianProfileId`) REFERENCES `ElectricianProfiles` (`ProfileId`) ON DELETE RESTRICT,
    CONSTRAINT `FK_TechnicianAuditLogs_Users_AdminId` FOREIGN KEY (`AdminId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT
) CHARACTER SET=utf8mb4;

CREATE INDEX `IX_TechnicianAuditLogs_AdminId` ON `TechnicianAuditLogs` (`AdminId`);

CREATE INDEX `IX_TechnicianAuditLogs_ElectricianProfileId` ON `TechnicianAuditLogs` (`ElectricianProfileId`);

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261119143834_AddTechnicianAuditLog', '8.0.10');

COMMIT;

START TRANSACTION;

ALTER TABLE `JobUsedEquipments` ADD `AdminReviewNotes` varchar(1000) CHARACTER SET utf8mb4 NULL;

ALTER TABLE `JobUsedEquipments` ADD `ReviewedAt` datetime(6) NULL;

ALTER TABLE `JobUsedEquipments` ADD `ReviewedByAdminId` int NULL;

ALTER TABLE `JobUsedEquipments` ADD `Status` varchar(50) CHARACTER SET utf8mb4 NOT NULL DEFAULT 'Legacy';

ALTER TABLE `EquipmentCatalog` ADD `ConcurrencyVersion` int NOT NULL DEFAULT 1;

ALTER TABLE `EquipmentCatalog` ADD `Description` varchar(1000) CHARACTER SET utf8mb4 NULL;

ALTER TABLE `EquipmentCatalog` ADD `IsActive` tinyint(1) NOT NULL DEFAULT TRUE;

ALTER TABLE `EquipmentCatalog` ADD `ItemName` varchar(150) CHARACTER SET utf8mb4 NOT NULL DEFAULT '';


                UPDATE EquipmentCatalog
                SET ItemName = CASE
                    WHEN TRIM(CONCAT(COALESCE(BrandName, ''), ' ', COALESCE(Specification, ''))) <> ''
                        THEN TRIM(CONCAT(COALESCE(BrandName, ''), ' ', COALESCE(Specification, '')))
                    WHEN COALESCE(Specification, '') <> ''
                        THEN Specification
                    WHEN COALESCE(BrandName, '') <> ''
                        THEN BrandName
                    ELSE COALESCE(Category, 'Electrical Equipment')
                END
                WHERE ItemName IS NULL OR ItemName = '';
            

ALTER TABLE `EquipmentCatalog` ADD `PriceVarianceThreshold` decimal(5,2) NOT NULL DEFAULT 5.0;

ALTER TABLE `EquipmentCatalog` ADD `Unit` varchar(50) CHARACTER SET utf8mb4 NOT NULL DEFAULT 'Unit';

CREATE TABLE `EquipmentPriceHistories` (
    `Id` int NOT NULL AUTO_INCREMENT,
    `CatalogItemId` int NOT NULL,
    `OldPrice` decimal(18,2) NOT NULL,
    `NewPrice` decimal(18,2) NOT NULL,
    `ChangePercentage` decimal(5,2) NOT NULL,
    `Reason` varchar(1000) CHARACTER SET utf8mb4 NULL,
    `ChangedByAdminId` int NOT NULL,
    `EffectiveDateUtc` datetime(6) NOT NULL,
    CONSTRAINT `PK_EquipmentPriceHistories` PRIMARY KEY (`Id`),
    CONSTRAINT `FK_EquipmentPriceHistories_EquipmentCatalog_CatalogItemId` FOREIGN KEY (`CatalogItemId`) REFERENCES `EquipmentCatalog` (`ItemId`) ON DELETE RESTRICT,
    CONSTRAINT `FK_EquipmentPriceHistories_Users_ChangedByAdminId` FOREIGN KEY (`ChangedByAdminId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT
) CHARACTER SET=utf8mb4;

CREATE INDEX `IX_JobUsedEquipments_ReviewedByAdminId` ON `JobUsedEquipments` (`ReviewedByAdminId`);

CREATE INDEX `IX_EquipmentCatalog_Category` ON `EquipmentCatalog` (`Category`);

CREATE INDEX `IX_EquipmentCatalog_IsActive` ON `EquipmentCatalog` (`IsActive`);

CREATE INDEX `IX_EquipmentPriceHistories_CatalogItemId` ON `EquipmentPriceHistories` (`CatalogItemId`);

CREATE INDEX `IX_EquipmentPriceHistories_ChangedByAdminId` ON `EquipmentPriceHistories` (`ChangedByAdminId`);

CREATE INDEX `IX_EquipmentPriceHistories_EffectiveDateUtc` ON `EquipmentPriceHistories` (`EffectiveDateUtc`);

ALTER TABLE `JobUsedEquipments` ADD CONSTRAINT `FK_JobUsedEquipments_Users_ReviewedByAdminId` FOREIGN KEY (`ReviewedByAdminId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT;

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261119151454_AddEquipmentPriceControlAndHistory', '8.0.10');

COMMIT;

START TRANSACTION;


DROP PROCEDURE IF EXISTS ValidateNoDuplicateJobEquipment;

DELIMITER //
CREATE PROCEDURE ValidateNoDuplicateJobEquipment()
BEGIN
    DECLARE duplicate_count INT DEFAULT 0;

    SELECT COUNT(*) INTO duplicate_count
    FROM (
        SELECT JobId, CatalogItemId
        FROM JobUsedEquipments
        WHERE CatalogItemId IS NOT NULL
        GROUP BY JobId, CatalogItemId
        HAVING COUNT(*) > 1
    ) AS duplicates;

    IF duplicate_count > 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Migration AddUniqueConstraintToJobUsedEquipment aborted: Duplicate (JobId, CatalogItemId) records exist in JobUsedEquipments. To prevent data loss and preserve catalog relationships, please manually inspect and resolve duplicate claims before applying the unique index.';
    END IF;
END //
DELIMITER ;

CALL ValidateNoDuplicateJobEquipment();

DROP PROCEDURE IF EXISTS ValidateNoDuplicateJobEquipment;
            

CREATE UNIQUE INDEX `IX_JobUsedEquipments_JobId_CatalogItemId` ON `JobUsedEquipments` (`JobId`, `CatalogItemId`);

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261119154416_AddUniqueConstraintToJobUsedEquipment', '8.0.10');

COMMIT;

START TRANSACTION;

ALTER TABLE `Users` ADD `AccountStatus` varchar(30) CHARACTER SET utf8mb4 NOT NULL DEFAULT 'Active';

ALTER TABLE `Users` ADD `ConcurrencyVersion` int NOT NULL DEFAULT 1;

ALTER TABLE `Users` ADD `DeactivatedAt` datetime(6) NULL;

ALTER TABLE `Users` ADD `IsActive` tinyint(1) NOT NULL DEFAULT TRUE;

ALTER TABLE `Users` ADD `SuspendedAt` datetime(6) NULL;

ALTER TABLE `Users` ADD `SuspensionReason` varchar(500) CHARACTER SET utf8mb4 NULL;

CREATE INDEX `IX_Users_AccountStatus` ON `Users` (`AccountStatus`);

CREATE INDEX `IX_Users_IsActive` ON `Users` (`IsActive`);

CREATE INDEX `IX_Users_Role` ON `Users` (`Role`);

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261120091720_AddUserAccountLifecycleAndStatus', '8.0.10');

COMMIT;

START TRANSACTION;

ALTER TABLE `Jobs` ADD `AssignedAt` datetime(6) NULL;

ALTER TABLE `Jobs` ADD `AssignedByAdminId` int NULL;

ALTER TABLE `Jobs` ADD `CancellationReason` varchar(500) CHARACTER SET utf8mb4 NULL;

ALTER TABLE `Jobs` ADD `CancelledAt` datetime(6) NULL;

ALTER TABLE `Jobs` ADD `CancelledByUserId` int NULL;

ALTER TABLE `Jobs` ADD `CompletedAt` datetime(6) NULL;

ALTER TABLE `Jobs` ADD `ConcurrencyVersion` int NOT NULL DEFAULT 1;

ALTER TABLE `Jobs` ADD `DisputeReason` varchar(500) CHARACTER SET utf8mb4 NULL;

ALTER TABLE `Jobs` ADD `DisputeResolutionNotes` varchar(1000) CHARACTER SET utf8mb4 NULL;

ALTER TABLE `Jobs` ADD `DisputeResolvedAt` datetime(6) NULL;

CREATE INDEX `IX_Jobs_AssignedByAdminId` ON `Jobs` (`AssignedByAdminId`);

CREATE INDEX `IX_Jobs_CancelledByUserId` ON `Jobs` (`CancelledByUserId`);

CREATE INDEX `IX_Jobs_IsEmergency` ON `Jobs` (`IsEmergency`);

CREATE INDEX `IX_Jobs_JobType` ON `Jobs` (`JobType`);

CREATE INDEX `IX_Jobs_Status` ON `Jobs` (`Status`);

ALTER TABLE `Jobs` ADD CONSTRAINT `FK_Jobs_Users_AssignedByAdminId` FOREIGN KEY (`AssignedByAdminId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT;

ALTER TABLE `Jobs` ADD CONSTRAINT `FK_Jobs_Users_CancelledByUserId` FOREIGN KEY (`CancelledByUserId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT;

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261120094927_AddJobOperationsFoundation', '8.0.10');

COMMIT;

START TRANSACTION;

CREATE TABLE `TechnicianPayoutRecords` (
    `PayoutId` int NOT NULL AUTO_INCREMENT,
    `ElectricianProfileId` int NOT NULL,
    `Amount` decimal(18,2) NOT NULL,
    `BankName` varchar(100) CHARACTER SET utf8mb4 NOT NULL,
    `AccountNumberMasked` varchar(30) CHARACTER SET utf8mb4 NOT NULL,
    `BankTransferReference` varchar(100) CHARACTER SET utf8mb4 NOT NULL,
    `RecordedByAdminId` int NOT NULL,
    `DisbursedAtUtc` datetime(6) NOT NULL,
    `AdminNotes` varchar(500) CHARACTER SET utf8mb4 NOT NULL,
    CONSTRAINT `PK_TechnicianPayoutRecords` PRIMARY KEY (`PayoutId`),
    CONSTRAINT `FK_TechnicianPayoutRecords_ElectricianProfiles_ElectricianProfi~` FOREIGN KEY (`ElectricianProfileId`) REFERENCES `ElectricianProfiles` (`ProfileId`) ON DELETE RESTRICT,
    CONSTRAINT `FK_TechnicianPayoutRecords_Users_RecordedByAdminId` FOREIGN KEY (`RecordedByAdminId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT
) CHARACTER SET=utf8mb4;

CREATE TABLE `WalletTransactions` (
    `TransactionId` bigint NOT NULL AUTO_INCREMENT,
    `ElectricianProfileId` int NOT NULL,
    `JobId` int NULL,
    `PaymentTransactionId` int NULL,
    `PayoutRecordId` int NULL,
    `Amount` decimal(18,2) NOT NULL,
    `BalanceBefore` decimal(18,2) NOT NULL,
    `BalanceAfter` decimal(18,2) NOT NULL,
    `TransactionType` int NOT NULL,
    `Description` varchar(255) CHARACTER SET utf8mb4 NOT NULL,
    `InitiatedByAdminId` int NULL,
    `ExternalReferenceNumber` varchar(100) CHARACTER SET utf8mb4 NULL,
    `CreatedAtUtc` datetime(6) NOT NULL,
    CONSTRAINT `PK_WalletTransactions` PRIMARY KEY (`TransactionId`),
    CONSTRAINT `FK_WalletTransactions_ElectricianProfiles_ElectricianProfileId` FOREIGN KEY (`ElectricianProfileId`) REFERENCES `ElectricianProfiles` (`ProfileId`) ON DELETE RESTRICT,
    CONSTRAINT `FK_WalletTransactions_Jobs_JobId` FOREIGN KEY (`JobId`) REFERENCES `Jobs` (`JobId`) ON DELETE RESTRICT,
    CONSTRAINT `FK_WalletTransactions_PaymentTransactions_PaymentTransactionId` FOREIGN KEY (`PaymentTransactionId`) REFERENCES `PaymentTransactions` (`TransactionId`) ON DELETE RESTRICT,
    CONSTRAINT `FK_WalletTransactions_TechnicianPayoutRecords_PayoutRecordId` FOREIGN KEY (`PayoutRecordId`) REFERENCES `TechnicianPayoutRecords` (`PayoutId`) ON DELETE RESTRICT,
    CONSTRAINT `FK_WalletTransactions_Users_InitiatedByAdminId` FOREIGN KEY (`InitiatedByAdminId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT
) CHARACTER SET=utf8mb4;

CREATE INDEX `IX_TechnicianPayoutRecords_DisbursedAtUtc` ON `TechnicianPayoutRecords` (`DisbursedAtUtc`);

CREATE INDEX `IX_TechnicianPayoutRecords_ElectricianProfileId` ON `TechnicianPayoutRecords` (`ElectricianProfileId`);

CREATE INDEX `IX_TechnicianPayoutRecords_RecordedByAdminId` ON `TechnicianPayoutRecords` (`RecordedByAdminId`);

CREATE INDEX `IX_WalletTransactions_CreatedAtUtc` ON `WalletTransactions` (`CreatedAtUtc`);

CREATE INDEX `IX_WalletTransactions_ElectricianProfileId` ON `WalletTransactions` (`ElectricianProfileId`);

CREATE INDEX `IX_WalletTransactions_InitiatedByAdminId` ON `WalletTransactions` (`InitiatedByAdminId`);

CREATE INDEX `IX_WalletTransactions_JobId` ON `WalletTransactions` (`JobId`);

CREATE INDEX `IX_WalletTransactions_PaymentTransactionId` ON `WalletTransactions` (`PaymentTransactionId`);

CREATE UNIQUE INDEX `IX_WalletTransactions_PaymentTransactionId_TransactionType` ON `WalletTransactions` (`PaymentTransactionId`, `TransactionType`);

CREATE INDEX `IX_WalletTransactions_PayoutRecordId` ON `WalletTransactions` (`PayoutRecordId`);

CREATE INDEX `IX_WalletTransactions_TransactionType` ON `WalletTransactions` (`TransactionType`);

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261121111431_AddAdminFinancialLedgerAndPayouts', '8.0.10');

COMMIT;

START TRANSACTION;

ALTER TABLE `Jobs` ADD `AgreedLabourAmount` decimal(18,2) NULL;

ALTER TABLE `Jobs` ADD `AgreedLabourAmountSetAtUtc` datetime(6) NULL;

ALTER TABLE `Jobs` ADD `AgreedLabourAmountSetByAdminId` int NULL;

ALTER TABLE `Jobs` ADD `AgreedLabourNotes` varchar(500) CHARACTER SET utf8mb4 NULL;

CREATE TABLE `JobAgreedLabourAudits` (
    `Id` int NOT NULL AUTO_INCREMENT,
    `JobId` int NOT NULL,
    `PreviousAmount` decimal(18,2) NULL,
    `NewAmount` decimal(18,2) NOT NULL,
    `AdminId` int NOT NULL,
    `ChangedAtUtc` datetime(6) NOT NULL,
    `Notes` varchar(500) CHARACTER SET utf8mb4 NULL,
    CONSTRAINT `PK_JobAgreedLabourAudits` PRIMARY KEY (`Id`),
    CONSTRAINT `FK_JobAgreedLabourAudits_Jobs_JobId` FOREIGN KEY (`JobId`) REFERENCES `Jobs` (`JobId`) ON DELETE CASCADE,
    CONSTRAINT `FK_JobAgreedLabourAudits_Users_AdminId` FOREIGN KEY (`AdminId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT
) CHARACTER SET=utf8mb4;

CREATE INDEX `IX_Jobs_AgreedLabourAmountSetByAdminId` ON `Jobs` (`AgreedLabourAmountSetByAdminId`);

CREATE INDEX `IX_JobAgreedLabourAudits_AdminId` ON `JobAgreedLabourAudits` (`AdminId`);

CREATE INDEX `IX_JobAgreedLabourAudits_ChangedAtUtc` ON `JobAgreedLabourAudits` (`ChangedAtUtc`);

CREATE INDEX `IX_JobAgreedLabourAudits_JobId` ON `JobAgreedLabourAudits` (`JobId`);

ALTER TABLE `Jobs` ADD CONSTRAINT `FK_Jobs_Users_AgreedLabourAmountSetByAdminId` FOREIGN KEY (`AgreedLabourAmountSetByAdminId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT;

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261121140515_AddJobAgreedLabourAmountAndAudit', '8.0.10');

COMMIT;

START TRANSACTION;

CREATE TABLE `AdminAuditLogs` (
    `AuditLogId` bigint NOT NULL AUTO_INCREMENT,
    `AdminUserId` int NOT NULL,
    `ActionType` varchar(100) CHARACTER SET utf8mb4 NOT NULL,
    `EntityType` varchar(100) CHARACTER SET utf8mb4 NOT NULL,
    `EntityId` varchar(100) CHARACTER SET utf8mb4 NOT NULL,
    `Description` varchar(1000) CHARACTER SET utf8mb4 NOT NULL,
    `OldValues` longtext CHARACTER SET utf8mb4 NULL,
    `NewValues` longtext CHARACTER SET utf8mb4 NULL,
    `Reason` varchar(1000) CHARACTER SET utf8mb4 NULL,
    `IpAddress` varchar(50) CHARACTER SET utf8mb4 NULL,
    `CreatedAtUtc` datetime(6) NOT NULL,
    CONSTRAINT `PK_AdminAuditLogs` PRIMARY KEY (`AuditLogId`),
    CONSTRAINT `FK_AdminAuditLogs_Users_AdminUserId` FOREIGN KEY (`AdminUserId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT
) CHARACTER SET=utf8mb4;

CREATE INDEX `IX_AdminAuditLogs_ActionType` ON `AdminAuditLogs` (`ActionType`);

CREATE INDEX `IX_AdminAuditLogs_AdminUserId` ON `AdminAuditLogs` (`AdminUserId`);

CREATE INDEX `IX_AdminAuditLogs_CreatedAtUtc` ON `AdminAuditLogs` (`CreatedAtUtc`);

CREATE INDEX `IX_AdminAuditLogs_EntityType_EntityId` ON `AdminAuditLogs` (`EntityType`, `EntityId`);

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261121153829_AddUnifiedAdminAuditLogs', '8.0.10');

COMMIT;

START TRANSACTION;

ALTER TABLE `ElectricianProfiles` ADD `TechnicalSkillAssessmentNote` varchar(1000) CHARACTER SET utf8mb4 NULL;

ALTER TABLE `ElectricianProfiles` ADD `TechnicalSkillRatedAtUtc` datetime(6) NULL;

ALTER TABLE `ElectricianProfiles` ADD `TechnicalSkillRatedByAdminId` int NULL;

ALTER TABLE `ElectricianProfiles` ADD `TechnicalSkillRating` int NULL;

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261122034715_AddTechnicianTechnicalSkillRating', '8.0.10');

COMMIT;

START TRANSACTION;

ALTER TABLE `WalletTransactions` ADD `CommissionDebtAfter` decimal(18,2) NOT NULL DEFAULT 0.0;

ALTER TABLE `WalletTransactions` ADD `CommissionDebtBefore` decimal(18,2) NOT NULL DEFAULT 0.0;

ALTER TABLE `WalletTransactions` ADD `CommissionDebtRecovered` decimal(18,2) NOT NULL DEFAULT 0.0;

ALTER TABLE `TechnicianPayoutRecords` ADD `IsReversed` tinyint(1) NOT NULL DEFAULT FALSE;

ALTER TABLE `TechnicianPayoutRecords` ADD `ReversalReason` varchar(500) CHARACTER SET utf8mb4 NULL;

ALTER TABLE `TechnicianPayoutRecords` ADD `ReversalTransactionId` bigint NULL;

ALTER TABLE `TechnicianPayoutRecords` ADD `ReversedAtUtc` datetime(6) NULL;

ALTER TABLE `ElectricianProfiles` ADD `OutstandingCommissionDebt` decimal(18,2) NOT NULL DEFAULT 0.0;

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261122044036_AddCommissionDebtTrackingAndCashDebit', '8.0.10');

COMMIT;

START TRANSACTION;

ALTER TABLE `ElectricianProfiles` ADD COLUMN `AdditionalQualificationUrlsJson` longtext CHARACTER SET utf8mb4 NULL;

ALTER TABLE `ElectricianProfiles` ADD COLUMN `NicNumber` varchar(12) CHARACTER SET utf8mb4 NOT NULL DEFAULT '';

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261128225310_AddElectricianKycAndAdditionalQualifications', '8.0.10');

COMMIT;

START TRANSACTION;

ALTER TABLE `Users` ADD `Address` varchar(300) CHARACTER SET utf8mb4 NOT NULL DEFAULT '';

ALTER TABLE `Users` ADD `PermanentDistrict` varchar(80) CHARACTER SET utf8mb4 NULL;

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261129005034_AddUserAddressAndDistrict', '8.0.10');

COMMIT;

START TRANSACTION;

ALTER TABLE `Jobs` ADD COLUMN `StartedAt` datetime(6) NULL;

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261129153000_AddJobStartedAt', '8.0.10');

COMMIT;

START TRANSACTION;

CREATE TABLE `TechnicianPayoutRequests` (
    `PayoutRequestId` int NOT NULL AUTO_INCREMENT,
    `ElectricianProfileId` int NOT NULL,
    `Amount` decimal(18,2) NOT NULL,
    `BankName` varchar(100) CHARACTER SET utf8mb4 NOT NULL,
    `AccountNumberMasked` varchar(30) CHARACTER SET utf8mb4 NOT NULL,
    `Notes` varchar(500) CHARACTER SET utf8mb4 NOT NULL,
    `Status` varchar(30) CHARACTER SET utf8mb4 NOT NULL DEFAULT 'Pending',
    `SettledPayoutRecordId` int NULL,
    `RequestedAtUtc` datetime(6) NOT NULL,
    CONSTRAINT `PK_TechnicianPayoutRequests` PRIMARY KEY (`PayoutRequestId`),
    CONSTRAINT `FK_TechnicianPayoutRequests_ElectricianProfiles_ElectricianProfi` FOREIGN KEY (`ElectricianProfileId`) REFERENCES `ElectricianProfiles` (`ProfileId`) ON DELETE RESTRICT
) CHARACTER SET=utf8mb4;

CREATE INDEX `IX_TechnicianPayoutRequests_ElectricianProfileId` ON `TechnicianPayoutRequests` (`ElectricianProfileId`);

CREATE INDEX `IX_TechnicianPayoutRequests_RequestedAtUtc` ON `TechnicianPayoutRequests` (`RequestedAtUtc`);

CREATE INDEX `IX_TechnicianPayoutRequests_Status` ON `TechnicianPayoutRequests` (`Status`);

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261130040000_AddTechnicianPayoutRequests', '8.0.10');

COMMIT;

