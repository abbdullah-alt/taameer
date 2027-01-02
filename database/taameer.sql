-- ============================================================================
-- Taameer — 3D Home Design & Verified Contractor Booking System (MySQL DDL)
-- Import via phpMyAdmin or: mysql -u root < database/taameer.sql
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `taameer_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `taameer_db`;

DROP TABLE IF EXISTS `payments`;
DROP TABLE IF EXISTS `bookings`;
DROP TABLE IF EXISTS `users`;
DROP TABLE IF EXISTS `contractors`;

CREATE TABLE `contractors` (
  `id` VARCHAR(40) NOT NULL PRIMARY KEY,
  `name` VARCHAR(140) NOT NULL,
  `lead_name` VARCHAR(120) NOT NULL,
  `city` VARCHAR(60) NOT NULL,
  `areas_json` JSON NOT NULL,
  `specialty` VARCHAR(100) NOT NULL,
  `modes_json` JSON NOT NULL,
  `verified` TINYINT(1) NOT NULL DEFAULT 1,
  `badge` VARCHAR(100) NOT NULL DEFAULT 'Taameer Verified',
  `rating` DECIMAL(2,1) NOT NULL DEFAULT 4.8,
  `completed_jobs` INT NOT NULL DEFAULT 0,
  `on_time_rate` INT NOT NULL DEFAULT 95,
  `visit_fee_pkr` INT NOT NULL DEFAULT 2500,
  `rate_label` VARCHAR(80) NOT NULL,
  `experience_years` INT NOT NULL DEFAULT 5,
  `tags_json` JSON NOT NULL,
  `bio` TEXT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `phone` VARCHAR(30) DEFAULT '',
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('homeowner','contractor','admin') NOT NULL DEFAULT 'homeowner',
  `contractor_id` VARCHAR(40) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_users_contractor` FOREIGN KEY (`contractor_id`) REFERENCES `contractors`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE `bookings` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `booking_ref` VARCHAR(30) NOT NULL UNIQUE,
  `user_id` INT NOT NULL,
  `contractor_id` VARCHAR(40) NOT NULL,
  `customer_name` VARCHAR(120) NOT NULL,
  `customer_phone` VARCHAR(30) DEFAULT '',
  `customer_email` VARCHAR(160) DEFAULT '',
  `mode` ENUM('renovate','scratch') NOT NULL DEFAULT 'renovate',
  `project_title` VARCHAR(160) NOT NULL,
  `city` VARCHAR(60) NOT NULL,
  `area` VARCHAR(180) DEFAULT '',
  `visit_date` DATE NOT NULL,
  `time_slot` VARCHAR(40) NOT NULL,
  `expected_finish_date` DATE NOT NULL,
  `estimated_duration_days` INT NOT NULL DEFAULT 10,
  `estimated_pkr` BIGINT NOT NULL DEFAULT 0,
  `visit_fee_pkr` INT NOT NULL DEFAULT 2500,
  `paid_pkr` BIGINT NOT NULL DEFAULT 0,
  `milestone_index` INT NOT NULL DEFAULT 0,
  `status` ENUM('pending','confirmed','in_progress','completed','cancelled') NOT NULL DEFAULT 'confirmed',
  `notes` TEXT,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_conflict` (`contractor_id`, `visit_date`, `time_slot`),
  CONSTRAINT `fk_bookings_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_bookings_contractor` FOREIGN KEY (`contractor_id`) REFERENCES `contractors`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `payments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `booking_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `amount_pkr` BIGINT NOT NULL,
  `method` VARCHAR(40) NOT NULL DEFAULT 'Bank Transfer',
  `reference_no` VARCHAR(60) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_payments_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_payments_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Seed Verified Pakistani Contractors
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-101','Zainab & Sons Interiors','Engr. Hamza Tariq','Lahore','["DHA Phase 5-8","Model Town","Johar Town","Gulberg"]','Interior & Room Makeover','["renovate"]',1,'PEC & Taameer Verified',4.9,145,96,2500,'PKR 550 – 1,250 / sq.ft.',11,'["WPC Louvers","Nippon Paint","Media Walls","Gypsum Ceiling"]','Specializes in 5-to-12 day bedroom, TV lounge, and drawing-room transformations with itemized material bills.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-102','Margalla Builders & Developers','Ar. Salman Qureshi','Islamabad','["F-10","G-11","E-11","DHA Islamabad","Bahria Enclave"]','Full House Construction','["scratch","renovate"]',1,'CDA Approved & PEC Registered',4.8,84,94,5000,'PKR 2,850 – 5,900 / sq.ft.',14,'["5-10 Marla Turnkey","1 Kanal Villas","Grey Structure","Overseas Weekly Video"]','End-to-end plot-to-handover construction with weekly dashboard photo logs built for local and overseas families.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-103','Karachi Craft Studio','Bilal Siddiqui','Karachi','["DHA Phase 1-8","Clifton","PECHS","Gulshan-e-Iqbal"]','Kitchen & Woodwork','["renovate"]',1,'Taameer Verified',4.7,128,92,2000,'PKR 700 – 1,500 / sq.ft.',9,'["UV Acrylic Kitchens","Wardrobes","Quartz Countertops","False Ceiling"]','Moisture-resistant kitchen cabinetry, custom wardrobes, and lighting upgrades tailored for Karachi\'s coastal climate.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-104','Ravi Grey & Turnkey Works','Haji Muhammad Akram','Lahore','["Bahria Town","Lake City","DHA","Wapda Town"]','Full House Construction','["scratch"]',1,'LDA Experienced & Verified',4.8,118,95,4000,'PKR 2,700 – 5,600 / sq.ft.',18,'["Grey Structure","A-Category Turnkey","Steel & Concrete QA","5 & 10 Marla"]','Transparent labor-and-material BOQ construction with zero hidden markups and milestone-linked stage payments.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-105','Potohar Paint & Ceiling Crew','Usman Mahmood','Rawalpindi','["Bahria Town Ph 1-8","Chaklala Scheme 3","Satellite Town","DHA"]','Paint & False Ceiling','["renovate"]',1,'Taameer Verified',4.6,240,97,1500,'PKR 320 – 780 / sq.ft.',8,'["Weather Shield","Gypsum POP","LED Cove Profiles","Accent Walls"]','Fast-turnaround 3-to-5 day room paint, dampness treatment, and modern gypsum ceiling installation.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-106','Indus Arch & Turnkey Co.','Engr. Ayesha Kamran','Karachi','["DHA","Bahria Town Karachi","North Nazimabad","Scheme 33"]','Full House Construction','["scratch","renovate"]',1,'PEC Registered Builder',4.9,76,96,4500,'PKR 2,950 – 6,200 / sq.ft.',12,'["Modern Elevations","Turnkey Villas","MEP Engineering","3D Walkthroughs"]','Architect-led construction team delivering modern minimalist elevations and complete interior finishing.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-107','Capital Wood & Lounge Makers','Faisal Abbasi','Islamabad','["F-7","F-8","G-9","G-13","I-8"]','Interior & Room Makeover','["renovate"]',1,'Taameer Verified',4.8,152,93,2500,'PKR 600 – 1,350 / sq.ft.',10,'["Walnut Veneer","TV Console Walls","Warm Lighting","Flooring"]','Bespoke TV lounges, bedrooms, and home offices crafted with locally sourced walnut veneer and brass accents.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-108','Chenab Modern Construction','Engr. Umar Farooq','Faisalabad','["Peoples Colony","Model Town","FDA City","Eden Valley"]','Full House Construction','["scratch","renovate"]',1,'PEC Registered Builder',4.7,92,94,3000,'PKR 2,600 – 5,300 / sq.ft.',13,'["3-10 Marla Homes","Spanish Facades","Grey Structure","Full Renovation"]','Reliable residential construction and full-house remodeling across Faisalabad with milestone accountability.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-109','Lahore Archline & Finishers','Ar. Sanaullah Cheema','Lahore','["DHA Phase 1-9","Gulberg","Cavalry Ground","Bahria Orchard"]','Full House Construction','["scratch","renovate"]',1,'PEC & PCATP Verified',4.9,114,97,3500,'PKR 2,900 – 6,400 / sq.ft.',15,'["1 Kanal Luxury","10 Marla Modern","Turnkey Interior","3D Elevation"]','Design-build architects handling both luxury 1 Kanal villas from scratch and full-floor interior makeovers.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-110','Shalimar Paint & Woodworks','Kamran Butt','Lahore','["Johar Town","Wapda Town","Valencia","Model Town"]','Paint & False Ceiling','["renovate"]',1,'Taameer Verified',4.7,285,95,1500,'PKR 340 – 820 / sq.ft.',10,'["Master Paint","WPC Panels","Gypsum Cove","Quick 4-Day Finish"]','Budget-friendly room painting, WPC accent walls, and false ceiling upgrades with transparent daily progress.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-111','TwinCity Turnkey Constructors','Engr. Waqas Javed','Islamabad','["DHA Islamabad","Bahria Town","B-17","D-12","G-13"]','Full House Construction','["scratch","renovate"]',1,'PEC C-4 Registered',4.8,72,95,4000,'PKR 2,750 – 5,700 / sq.ft.',11,'["5 & 7 Marla Homes","Basement Waterproofing","Grey Structure","Turnkey"]','Specialized in Islamabad sector and DHA plots with certified steel testing and milestone-based billing.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-112','Clifton Living & Remodels','Nadia Hussain','Karachi','["Clifton","DHA","KDA Scheme 1","Bahadurabad"]','Interior & Room Makeover','["renovate"]',1,'Taameer Verified',4.9,178,96,2500,'PKR 620 – 1,400 / sq.ft.',12,'["Marble & Brass","Lounge Makeovers","Flooring","Warm LED Design"]','Turnkey apartment and bungalow room makeovers with curated paint palettes and custom media consoles.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-113','Rawal Bricks & Turnkey Builders','Engr. Tariq Mehmood','Rawalpindi','["Bahria Town","DHA Ph 1-5","Chaklala","Adiala Road"]','Full House Construction','["scratch","renovate"]',1,'PEC Registered Builder',4.7,88,93,3000,'PKR 2,650 – 5,400 / sq.ft.',14,'["3-10 Marla Plots","Grey Structure","A-Category Turnkey","Plumbing & MEP"]','Experienced Rawalpindi construction crew for 3 Marla to 1 Kanal plots with fixed-rate stage agreements.');
INSERT INTO `contractors` (`id`,`name`,`lead_name`,`city`,`areas_json`,`specialty`,`modes_json`,`verified`,`badge`,`rating`,`completed_jobs`,`on_time_rate`,`visit_fee_pkr`,`rate_label`,`experience_years`,`tags_json`,`bio`) VALUES ('ctr-114','Lyallpur Interior & Kitchen Co.','Hassan Raza','Faisalabad','["Peoples Colony","Susan Road","Kohinoor","Wapda City"]','Kitchen & Woodwork','["renovate"]',1,'Taameer Verified',4.8,146,95,1800,'PKR 520 – 1,180 / sq.ft.',9,'["UV Kitchens","WPC Louvers","Bedroom Wardrobes","Paint & Ceiling"]','Modern room makeovers, custom woodwork, and kitchen renovations with guaranteed 7-day handover.');

-- Seed Demo Users (real bcrypt hashes)
-- Admin:      admin@taameer.pk / Admin@123
-- Homeowner:  ali@taameer.pk   / Home@123
-- Contractor: usman@taameer.pk / Build@123
INSERT INTO `users` (`id`,`full_name`,`email`,`phone`,`password_hash`,`role`,`contractor_id`) VALUES
  (1,'Taameer Admin','admin@taameer.pk','0300-0000001','$2y$10$oUPDcgPlHxfkcaXbNhkcFOvuNb0u9GaS2u9SZejceUrM/GtENB6ku','admin',NULL),
  (2,'Ali Hassan','ali@taameer.pk','0301-4567890','$2y$10$JcoHQ.KvGNVOEGjYTph.pugnT2qr99qAsqaRjtuNIkixFVPUVA4da','homeowner',NULL),
  (3,'Engr. Hamza Tariq','usman@taameer.pk','0321-7654321','$2y$10$kca72y/ie1zxAGilX.IGmeSWB8KyceZx7jPIeUbng7cwiPqPFt03i','contractor','ctr-101');

-- Seed Sample Bookings
INSERT INTO `bookings` (`id`,`booking_ref`,`user_id`,`contractor_id`,`customer_name`,`customer_phone`,`customer_email`,`mode`,`project_title`,`city`,`area`,`visit_date`,`time_slot`,`expected_finish_date`,`estimated_duration_days`,`estimated_pkr`,`visit_fee_pkr`,`paid_pkr`,`milestone_index`,`status`,`notes`) VALUES
  (1,'TM-2026-1042',2,'ctr-101','Ali Hassan','0301-4567890','ali@taameer.pk','renovate','Master Bedroom WPC Makeover','Lahore','DHA Phase 6',DATE_ADD(CURDATE(), INTERVAL 2 DAY),'11:00 AM - 01:00 PM',DATE_ADD(CURDATE(), INTERVAL 14 DAY),12,385000,2500,120000,2,'in_progress','Include warm LED cove lighting and oak WPC louvers.'),
  (2,'TM-2026-1088',2,'ctr-102','Ali Hassan','0301-4567890','ali@taameer.pk','scratch','10 Marla Turnkey Spanish Villa','Islamabad','DHA Phase 2',DATE_ADD(CURDATE(), INTERVAL 5 DAY),'02:00 PM - 04:00 PM',DATE_ADD(CURDATE(), INTERVAL 240 DAY),240,18500000,5000,2500000,1,'confirmed','Weekly video progress updates requested.');

-- Seed Sample Payments
INSERT INTO `payments` (`booking_id`,`user_id`,`amount_pkr`,`method`,`reference_no`) VALUES
  (1,2,120000,'Bank Transfer','HBL-884210'),
  (2,2,2500000,'Pay Order','MCB-992104');
