<?php
/**
 * Taameer — Bookings CRUD API (RBAC + Server-Side Double-Booking Conflict Guard)
 * Roles:
 *   - homeowner: creates & manages ONLY their own bookings
 *   - contractor: views assigned bookings & updates milestone/status
 *   - admin: full access to ALL bookings
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';

$method = allow_methods(['GET', 'POST', 'PUT', 'DELETE']);
$pdo = Database::getConnection();

function format_booking(array $r): array
{
    return [
        'id'                    => (int) $r['id'],
        'bookingRef'            => $r['booking_ref'],
        'userId'                => (int) $r['user_id'],
        'customerName'          => $r['customer_name'],
        'customerPhone'         => $r['customer_phone'],
        'customerEmail'         => $r['customer_email'],
        'contractorId'          => $r['contractor_id'],
        'contractorName'        => $r['contractor_name'] ?? '',
        'contractorLead'        => $r['contractor_lead'] ?? '',
        'mode'                  => $r['mode'],
        'projectTitle'          => $r['project_title'],
        'city'                  => $r['city'],
        'area'                  => $r['area'],
        'visitDate'             => $r['visit_date'],
        'timeSlot'              => $r['time_slot'],
        'expectedFinishDate'    => $r['expected_finish_date'],
        'estimatedDurationDays' => (int) $r['estimated_duration_days'],
        'estimatedPkr'          => (int) $r['estimated_pkr'],
        'visitFeePkr'           => (int) $r['visit_fee_pkr'],
        'paidPkr'               => (int) $r['paid_pkr'],
        'milestoneIndex'        => (int) $r['milestone_index'],
        'status'                => $r['status'],
        'notes'                 => $r['notes'],
        'createdAt'             => $r['created_at'],
        'updatedAt'             => $r['updated_at'],
    ];
}

// Public slot-availability check for conflict preview on book.html
if ($method === 'GET' && ($_GET['check_conflict'] ?? '') === '1') {
    $cid  = clean_text($_GET['contractor_id'] ?? '', 40);
    $date = clean_text($_GET['visit_date'] ?? '', 20);
    $slot = clean_text($_GET['time_slot'] ?? '', 40);
    $stmt = $pdo->prepare(
        "SELECT id, booking_ref FROM bookings
         WHERE contractor_id = ? AND visit_date = ? AND time_slot = ? AND status <> 'cancelled'
         LIMIT 1"
    );
    $stmt->execute([$cid, $date, $slot]);
    $hit = $stmt->fetch();
    send_json(['ok' => true, 'conflict' => (bool) $hit, 'bookingRef' => $hit['booking_ref'] ?? null]);
}

$user = require_auth();

if ($method === 'GET') {
    $baseSql = 'SELECT b.*, c.name AS contractor_name, c.lead_name AS contractor_lead
                FROM bookings b
                LEFT JOIN contractors c ON c.id = b.contractor_id';

    if ($user['role'] === 'admin') {
        $stmt = $pdo->query($baseSql . ' ORDER BY b.created_at DESC');
    } elseif ($user['role'] === 'contractor' && !empty($user['contractor_id'])) {
        $stmt = $pdo->prepare($baseSql . ' WHERE b.contractor_id = ? ORDER BY b.visit_date ASC');
        $stmt->execute([$user['contractor_id']]);
    } else {
        $stmt = $pdo->prepare($baseSql . ' WHERE b.user_id = ? ORDER BY b.created_at DESC');
        $stmt->execute([$user['id']]);
    }

    send_json(['ok' => true, 'bookings' => array_map('format_booking', $stmt->fetchAll())]);
}

if ($method === 'POST') {
    $d = read_json_body();
    $contractorId = clean_text($d['contractorId'] ?? '', 40);
    $mode         = strtolower(clean_text($d['mode'] ?? 'renovate', 20));
    $custName     = clean_text($d['customerName'] ?? $user['full_name'], 120);
    $custPhone    = clean_text($d['customerPhone'] ?? ($user['phone'] ?? ''), 30);
    $custEmail    = strtolower(clean_text($d['customerEmail'] ?? $user['email'], 160));
    $city         = clean_text($d['city'] ?? '', 60);
    $area         = clean_text($d['area'] ?? '', 180);
    $visitDate    = clean_text($d['visitDate'] ?? '', 20);
    $timeSlot     = clean_text($d['timeSlot'] ?? '', 40);
    $projectTitle = clean_text($d['projectTitle'] ?? ($mode === 'scratch' ? 'New House Construction' : 'Home Renovation'), 160);
    $notes        = clean_text($d['notes'] ?? '', 500);
    $estPkr       = max(0, (int) ($d['estimatedPkr'] ?? 0));
    $visitFee     = max(0, (int) ($d['visitFeePkr'] ?? 2500));
    $durationDays = max(1, (int) ($d['estimatedDurationDays'] ?? ($mode === 'scratch' ? 240 : 10)));

    if (!in_array($mode, ['renovate', 'scratch'], true)) {
        send_error('Invalid project mode.', 422);
    }
    if ($contractorId === '' || $city === '' || $visitDate === '' || $timeSlot === '') {
        send_error('Contractor, city, visit date, and time slot are required.', 422);
    }
    if (!is_valid_date($visitDate)) {
        send_error('Visit date must be in YYYY-MM-DD format.', 422);
    }
    if ($custEmail !== '' && !is_valid_email($custEmail)) {
        send_error('Please provide a valid email address.', 422);
    }

    // Verify contractor exists
    $cCheck = $pdo->prepare('SELECT id, visit_fee_pkr FROM contractors WHERE id = ? LIMIT 1');
    $cCheck->execute([$contractorId]);
    $ctr = $cCheck->fetch();
    if (!$ctr) {
        send_error('Selected contractor does not exist.', 404);
    }
    if ($visitFee === 0) {
        $visitFee = (int) $ctr['visit_fee_pkr'];
    }

    // Server-side Double-Booking Conflict Guard (returns HTTP 409 Conflict)
    $conflict = $pdo->prepare(
        "SELECT id, booking_ref FROM bookings
         WHERE contractor_id = ? AND visit_date = ? AND time_slot = ? AND status <> 'cancelled'
         LIMIT 1"
    );
    $conflict->execute([$contractorId, $visitDate, $timeSlot]);
    if ($conflict->fetch()) {
        send_error('Double-booking conflict: this contractor is already booked for that date and time slot.', 409);
    }

    $finishDate = (new DateTime($visitDate))->modify("+{$durationDays} days")->format('Y-m-d');
    $ref = 'TM-' . date('Y') . '-' . random_int(1000, 9999);

    $ins = $pdo->prepare(
        'INSERT INTO bookings
         (booking_ref, user_id, contractor_id, customer_name, customer_phone, customer_email, mode, project_title, city, area, visit_date, time_slot, expected_finish_date, estimated_duration_days, estimated_pkr, visit_fee_pkr, paid_pkr, milestone_index, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)'
    );
    $ins->execute([
        $ref, $user['id'], $contractorId, $custName, $custPhone, $custEmail,
        $mode, $projectTitle, $city, $area, $visitDate, $timeSlot,
        $finishDate, $durationDays, $estPkr, $visitFee, 0, 'confirmed', $notes,
    ]);
    $newId = (int) $pdo->lastInsertId();

    $fetch = $pdo->prepare(
        'SELECT b.*, c.name AS contractor_name, c.lead_name AS contractor_lead
         FROM bookings b LEFT JOIN contractors c ON c.id = b.contractor_id WHERE b.id = ? LIMIT 1'
    );
    $fetch->execute([$newId]);

    send_json(['ok' => true, 'booking' => format_booking($fetch->fetch()), 'message' => 'Booking confirmed in database.'], 201);
}

if ($method === 'PUT') {
    $d = read_json_body();
    $id = (int) ($d['id'] ?? ($_GET['id'] ?? 0));
    if ($id <= 0) {
        send_error('Valid booking ID is required.', 422);
    }

    $stmt = $pdo->prepare('SELECT * FROM bookings WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $existing = $stmt->fetch();
    if (!$existing) {
        send_error('Booking not found.', 404);
    }

    // RBAC ownership check
    $isOwner = (int) $existing['user_id'] === (int) $user['id'];
    $isAssignedContractor = $user['role'] === 'contractor' && ($user['contractor_id'] ?? '') === $existing['contractor_id'];
    if ($user['role'] !== 'admin' && !$isOwner && !$isAssignedContractor) {
        send_error('Forbidden: you cannot modify another user\'s booking.', 403);
    }

    $visitDate = clean_text($d['visitDate'] ?? $existing['visit_date'], 20);
    $timeSlot  = clean_text($d['timeSlot'] ?? $existing['time_slot'], 40);
    $notes     = clean_text($d['notes'] ?? $existing['notes'], 500);
    $status    = strtolower(clean_text($d['status'] ?? $existing['status'], 20));
    $milestone = isset($d['milestoneIndex']) ? max(0, min(5, (int) $d['milestoneIndex'])) : (int) $existing['milestone_index'];

    $allowedStatuses = ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled'];
    if (!in_array($status, $allowedStatuses, true)) {
        send_error('Invalid status value.', 422);
    }

    // Re-check conflict if date or slot changed
    if (($visitDate !== $existing['visit_date'] || $timeSlot !== $existing['time_slot']) && $status !== 'cancelled') {
        $chk = $pdo->prepare(
            "SELECT id FROM bookings
             WHERE contractor_id = ? AND visit_date = ? AND time_slot = ? AND status <> 'cancelled' AND id <> ?
             LIMIT 1"
        );
        $chk->execute([$existing['contractor_id'], $visitDate, $timeSlot, $id]);
        if ($chk->fetch()) {
            send_error('Cannot reschedule: that slot is already booked.', 409);
        }
    }

    $upd = $pdo->prepare(
        'UPDATE bookings SET visit_date=?, time_slot=?, notes=?, status=?, milestone_index=? WHERE id=?'
    );
    $upd->execute([$visitDate, $timeSlot, $notes, $status, $milestone, $id]);

    $fetch = $pdo->prepare(
        'SELECT b.*, c.name AS contractor_name, c.lead_name AS contractor_lead
         FROM bookings b LEFT JOIN contractors c ON c.id = b.contractor_id WHERE b.id = ? LIMIT 1'
    );
    $fetch->execute([$id]);

    send_json(['ok' => true, 'booking' => format_booking($fetch->fetch()), 'message' => 'Booking updated successfully.']);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? (read_json_body()['id'] ?? 0));
    if ($id <= 0) {
        send_error('Valid booking ID is required.', 422);
    }

    $stmt = $pdo->prepare('SELECT user_id FROM bookings WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $existing = $stmt->fetch();
    if (!$existing) {
        send_error('Booking not found.', 404);
    }

    if ($user['role'] !== 'admin' && (int) $existing['user_id'] !== (int) $user['id']) {
        send_error('Forbidden: you cannot delete another user\'s booking.', 403);
    }

    $del = $pdo->prepare('DELETE FROM bookings WHERE id = ?');
    $del->execute([$id]);
    send_json(['ok' => true, 'message' => 'Booking deleted permanently.']);
}
