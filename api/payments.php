<?php
/**
 * Taameer — Payments API (Transactional PKR Payment Logging)
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';

$method = allow_methods(['GET', 'POST']);
$user = require_auth();
$pdo = Database::getConnection();

if ($method === 'GET') {
    $bookingId = (int) ($_GET['booking_id'] ?? 0);
    if ($bookingId > 0) {
        $stmt = $pdo->prepare('SELECT * FROM payments WHERE booking_id = ? ORDER BY created_at DESC');
        $stmt->execute([$bookingId]);
    } elseif ($user['role'] === 'admin') {
        $stmt = $pdo->query('SELECT * FROM payments ORDER BY created_at DESC');
    } else {
        $stmt = $pdo->prepare('SELECT * FROM payments WHERE user_id = ? ORDER BY created_at DESC');
        $stmt->execute([$user['id']]);
    }
    send_json(['ok' => true, 'payments' => $stmt->fetchAll()]);
}

if ($method === 'POST') {
    $d = read_json_body();
    $bookingId = (int) ($d['bookingId'] ?? 0);
    $amount    = (int) ($d['amountPkr'] ?? 0);
    $payMethod = clean_text($d['method'] ?? 'Bank Transfer', 40);
    $refNo     = clean_text($d['referenceNo'] ?? ('PAY-' . random_int(10000, 99999)), 60);

    if ($bookingId <= 0 || $amount <= 0) {
        send_error('Valid booking ID and positive PKR amount are required.', 422);
    }

    $bStmt = $pdo->prepare('SELECT id, user_id, paid_pkr, estimated_pkr FROM bookings WHERE id = ? LIMIT 1');
    $bStmt->execute([$bookingId]);
    $booking = $bStmt->fetch();
    if (!$booking) {
        send_error('Booking not found.', 404);
    }
    if ($user['role'] !== 'admin' && (int) $booking['user_id'] !== (int) $user['id']) {
        send_error('Forbidden: cannot record payment on another user\'s booking.', 403);
    }

    $pdo->beginTransaction();
    try {
        $ins = $pdo->prepare(
            'INSERT INTO payments (booking_id, user_id, amount_pkr, method, reference_no)
             VALUES (?, ?, ?, ?, ?)'
        );
        $ins->execute([$bookingId, $user['id'], $amount, $payMethod, $refNo]);

        $newPaid = (int) $booking['paid_pkr'] + $amount;
        $upd = $pdo->prepare('UPDATE bookings SET paid_pkr = ? WHERE id = ?');
        $upd->execute([$newPaid, $bookingId]);

        $pdo->commit();
        send_json(['ok' => true, 'paidPkr' => $newPaid, 'referenceNo' => $refNo, 'message' => 'Payment recorded successfully.'], 201);
    } catch (Throwable $e) {
        $pdo->rollBack();
        send_error('Failed to record payment.', 500);
    }
}
