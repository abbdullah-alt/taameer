<?php
/**
 * Generates database/taameer.sql with real bcrypt password hashes
 * and all 14 contractors from data/contractors.json.
 */

$jsonPath = __DIR__ . '/../data/contractors.json';
$data = json_decode(file_get_contents($jsonPath), true);
$contractors = $data['contractors'] ?? [];

$adminHash = password_hash('Admin@123', PASSWORD_BCRYPT);
$homeHash  = password_hash('Home@123', PASSWORD_BCRYPT);
$ctrHash   = password_hash('Build@123', PASSWORD_BCRYPT);

function sql_str(string $v): string {
    return "'" . str_replace(["\\", "'"], ["\\\\", "\\'"], $v) . "'";
}

$sql = [];
$sql[] = "-- ============================================================================";
$sql[] = "-- Taameer — 3D Home Design & Verified Contractor Booking System (MySQL DDL)";
$sql[] = "-- Import via phpMyAdmin or: mysql -u root < database/taameer.sql";
$sql[] = "-- ============================================================================";
$sql[] = "";
$sql[] = "CREATE DATABASE IF NOT EXISTS `taameer_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;";
$sql[] = "USE `taameer_db`;";
$sql[] = "";
$sql[] = "DROP TABLE IF EXISTS `payments`;";
$sql[] = "DROP TABLE IF EXISTS `bookings`;";
$sql[] = "DROP TABLE IF EXISTS `users`;";
$sql[] = "DROP TABLE IF EXISTS `contractors`;";
$sql[] = "";
$sql[] = "CREATE TABLE `contractors` (";
$sql[] = "  `id` VARCHAR(40) NOT NULL PRIMARY KEY,";
$sql[] = "  `name` VARCHAR(140) NOT NULL,";
$sql[] = "  `lead_name` VARCHAR(120) NOT NULL,";
$sql[] = "  `city` VARCHAR(60) NOT NULL,";
$sql[] = "  `areas_json` JSON NOT NULL,";
$sql[] = "  `specialty` VARCHAR(100) NOT NULL,";
$sql[] = "  `modes_json` JSON NOT NULL,";
$sql[] = "  `verified` TINYINT(1) NOT NULL DEFAULT 1,";
$sql[] = "  `badge` VARCHAR(100) NOT NULL DEFAULT 'Taameer Verified',";
$sql[] = "  `rating` DECIMAL(2,1) NOT NULL DEFAULT 4.8,";
$sql[] = "  `completed_jobs` INT NOT NULL DEFAULT 0,";
$sql[] = "  `on_time_rate` INT NOT NULL DEFAULT 95,";
$sql[] = "  `visit_fee_pkr` INT NOT NULL DEFAULT 2500,";
$sql[] = "  `rate_label` VARCHAR(80) NOT NULL,";
$sql[] = "  `experience_years` INT NOT NULL DEFAULT 5,";
$sql[] = "  `tags_json` JSON NOT NULL,";
$sql[] = "  `bio` TEXT NOT NULL,";
$sql[] = "  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP";
$sql[] = ") ENGINE=InnoDB;";
$sql[] = "";
$sql[] = "CREATE TABLE `users` (";
$sql[] = "  `id` INT AUTO_INCREMENT PRIMARY KEY,";
$sql[] = "  `full_name` VARCHAR(120) NOT NULL,";
$sql[] = "  `email` VARCHAR(160) NOT NULL UNIQUE,";
$sql[] = "  `phone` VARCHAR(30) DEFAULT '',";
$sql[] = "  `password_hash` VARCHAR(255) NOT NULL,";
$sql[] = "  `role` ENUM('homeowner','contractor','admin') NOT NULL DEFAULT 'homeowner',";
$sql[] = "  `contractor_id` VARCHAR(40) NULL,";
$sql[] = "  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,";
$sql[] = "  CONSTRAINT `fk_users_contractor` FOREIGN KEY (`contractor_id`) REFERENCES `contractors`(`id`) ON DELETE SET NULL";
$sql[] = ") ENGINE=InnoDB;";
$sql[] = "";
$sql[] = "CREATE TABLE `bookings` (";
$sql[] = "  `id` INT AUTO_INCREMENT PRIMARY KEY,";
$sql[] = "  `booking_ref` VARCHAR(30) NOT NULL UNIQUE,";
$sql[] = "  `user_id` INT NOT NULL,";
$sql[] = "  `contractor_id` VARCHAR(40) NOT NULL,";
$sql[] = "  `customer_name` VARCHAR(120) NOT NULL,";
$sql[] = "  `customer_phone` VARCHAR(30) DEFAULT '',";
$sql[] = "  `customer_email` VARCHAR(160) DEFAULT '',";
$sql[] = "  `mode` ENUM('renovate','scratch') NOT NULL DEFAULT 'renovate',";
$sql[] = "  `project_title` VARCHAR(160) NOT NULL,";
$sql[] = "  `city` VARCHAR(60) NOT NULL,";
$sql[] = "  `area` VARCHAR(180) DEFAULT '',";
$sql[] = "  `visit_date` DATE NOT NULL,";
$sql[] = "  `time_slot` VARCHAR(40) NOT NULL,";
$sql[] = "  `expected_finish_date` DATE NOT NULL,";
$sql[] = "  `estimated_duration_days` INT NOT NULL DEFAULT 10,";
$sql[] = "  `estimated_pkr` BIGINT NOT NULL DEFAULT 0,";
$sql[] = "  `visit_fee_pkr` INT NOT NULL DEFAULT 2500,";
$sql[] = "  `paid_pkr` BIGINT NOT NULL DEFAULT 0,";
$sql[] = "  `milestone_index` INT NOT NULL DEFAULT 0,";
$sql[] = "  `status` ENUM('pending','confirmed','in_progress','completed','cancelled') NOT NULL DEFAULT 'confirmed',";
$sql[] = "  `notes` TEXT,";
$sql[] = "  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,";
$sql[] = "  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,";
$sql[] = "  INDEX `idx_conflict` (`contractor_id`, `visit_date`, `time_slot`),";
$sql[] = "  CONSTRAINT `fk_bookings_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,";
$sql[] = "  CONSTRAINT `fk_bookings_contractor` FOREIGN KEY (`contractor_id`) REFERENCES `contractors`(`id`) ON DELETE CASCADE";
$sql[] = ") ENGINE=InnoDB;";
$sql[] = "";
$sql[] = "CREATE TABLE `payments` (";
$sql[] = "  `id` INT AUTO_INCREMENT PRIMARY KEY,";
$sql[] = "  `booking_id` INT NOT NULL,";
$sql[] = "  `user_id` INT NOT NULL,";
$sql[] = "  `amount_pkr` BIGINT NOT NULL,";
$sql[] = "  `method` VARCHAR(40) NOT NULL DEFAULT 'Bank Transfer',";
$sql[] = "  `reference_no` VARCHAR(60) NOT NULL,";
$sql[] = "  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,";
$sql[] = "  CONSTRAINT `fk_payments_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON DELETE CASCADE,";
$sql[] = "  CONSTRAINT `fk_payments_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE";
$sql[] = ") ENGINE=InnoDB;";
$sql[] = "";
$sql[] = "-- Seed Verified Pakistani Contractors";
foreach ($contractors as $c) {
    $sql[] = sprintf(
        "INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES (%s,%s,%s,%s,%s,%s,%s,%d,%s,%.1f,%d,%d,%d,%s,%d,%s,%s);",
        sql_str($c['id']),
        sql_str($c['name']),
        sql_str($c['lead']),
        sql_str($c['city']),
        sql_str(json_encode($c['areas'])),
        sql_str($c['specialty']),
        sql_str(json_encode($c['modes'])),
        !empty($c['verified']) ? 1 : 0,
        sql_str($c['badge'] ?? 'Taameer Verified'),
        (float) $c['rating'],
        (int) $c['completedJobs'],
        (int) $c['onTimeRate'],
        (int) $c['visitFeePkr'],
        sql_str($c['rateLabel']),
        (int) $c['experienceYears'],
        sql_str(json_encode($c['tags'])),
        sql_str($c['bio'])
    );
}

$sql[] = "";
$sql[] = "-- Seed Demo Users (real bcrypt hashes)";
$sql[] = "-- Admin:      admin@taameer.pk / Admin@123";
$sql[] = "-- Homeowner:  ali@taameer.pk   / Home@123";
$sql[] = "-- Contractor: usman@taameer.pk / Build@123";
$sql[] = "INSERT INTO `users` (`id`,`full_name`,`email`,`phone`,`password_hash`,`role`,`contractor_id`) VALUES";
$sql[] = "  (1,'Taameer Admin','admin@taameer.pk','0300-0000001'," . sql_str($adminHash) . ",'admin',NULL),";
$sql[] = "  (2,'Ali Hassan','ali@taameer.pk','0301-4567890'," . sql_str($homeHash) . ",'homeowner',NULL),";
$sql[] = "  (3,'Engr. Hamza Tariq','usman@taameer.pk','0321-7654321'," . sql_str($ctrHash) . ",'contractor','ctr-101');";
$sql[] = "";
$sql[] = "-- Seed Sample Bookings";
$sql[] = "INSERT INTO `bookings` (`id`,`booking_ref`,`user_id`,`contractor_id`,`customer_name`,`customer_phone`,`customer_email`,`mode`,`project_title`,`city`,`area`,`visit_date`,`time_slot`,`expected_finish_date`,`estimated_duration_days`,`estimated_pkr`,`visit_fee_pkr`,`paid_pkr`,`milestone_index`,`status`,`notes`) VALUES";
$sql[] = "  (1,'TM-2026-1042',2,'ctr-101','Ali Hassan','0301-4567890','ali@taameer.pk','renovate','Master Bedroom WPC Makeover','Lahore','DHA Phase 6',DATE_ADD(CURDATE(), INTERVAL 2 DAY),'11:00 AM - 01:00 PM',DATE_ADD(CURDATE(), INTERVAL 14 DAY),12,385000,2500,120000,2,'in_progress','Include warm LED cove lighting and oak WPC louvers.'),";
$sql[] = "  (2,'TM-2026-1088',2,'ctr-102','Ali Hassan','0301-4567890','ali@taameer.pk','scratch','10 Marla Turnkey Spanish Villa','Islamabad','DHA Phase 2',DATE_ADD(CURDATE(), INTERVAL 5 DAY),'02:00 PM - 04:00 PM',DATE_ADD(CURDATE(), INTERVAL 240 DAY),240,18500000,5000,2500000,1,'confirmed','Weekly video progress updates requested.');";
$sql[] = "";
$sql[] = "-- Seed Sample Payments";
$sql[] = "INSERT INTO `payments` (`booking_id`,`user_id`,`amount_pkr`,`method`,`reference_no`) VALUES";
$sql[] = "  (1,2,120000,'Bank Transfer','HBL-884210'),";
$sql[] = "  (2,2,2500000,'Pay Order','MCB-992104');";

$outFile = __DIR__ . '/taameer.sql';
file_put_contents($outFile, implode("\n", $sql) . "\n");
echo "Generated {$outFile} with " . count($contractors) . " contractors.\n";
