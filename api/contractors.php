<?php
/**
 * Taameer — Contractors CRUD API
 * Public READ (with city/mode/search filters); Admin-only CREATE / UPDATE / DELETE.
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';

$method = allow_methods(['GET', 'POST', 'PUT', 'DELETE']);
$pdo = Database::getConnection();

function format_contractor(array $row): array
{
    return [
        'id'              => $row['id'],
        'name'            => $row['name'],
        'lead'            => $row['lead_name'],
        'city'            => $row['city'],
        'areas'           => json_decode($row['areas_json'] ?: '[]', true) ?: [],
        'specialty'       => $row['specialty'],
        'modes'           => json_decode($row['modes_json'] ?: '[]', true) ?: [],
        'verified'        => (bool) $row['verified'],
        'badge'           => $row['badge'],
        'rating'          => (float) $row['rating'],
        'completedJobs'   => (int) $row['completed_jobs'],
        'onTimeRate'      => (int) $row['on_time_rate'],
        'visitFeePkr'     => (int) $row['visit_fee_pkr'],
        'rateLabel'       => $row['rate_label'],
        'experienceYears' => (int) $row['experience_years'],
        'tags'            => json_decode($row['tags_json'] ?: '[]', true) ?: [],
        'bio'             => $row['bio'],
    ];
}

if ($method === 'GET') {
    $id = clean_text($_GET['id'] ?? '', 40);
    if ($id !== '') {
        $stmt = $pdo->prepare('SELECT * FROM contractors WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) {
            send_error('Contractor not found.', 404);
        }
        send_json(['ok' => true, 'contractor' => format_contractor($row)]);
    }

    $city = clean_text($_GET['city'] ?? '', 60);
    $mode = clean_text($_GET['mode'] ?? '', 20);
    $q    = clean_text($_GET['q'] ?? '', 100);

    $sql = 'SELECT * FROM contractors WHERE 1=1';
    $params = [];

    if ($city !== '' && strtolower($city) !== 'all') {
        $sql .= ' AND LOWER(city) = LOWER(?)';
        $params[] = $city;
    }
    if ($mode !== '' && strtolower($mode) !== 'all') {
        $sql .= ' AND modes_json LIKE ?';
        $params[] = '%"' . $mode . '"%';
    }
    if ($q !== '') {
        $like = '%' . $q . '%';
        $sql .= ' AND (name LIKE ? OR specialty LIKE ? OR lead_name LIKE ? OR bio LIKE ? OR tags_json LIKE ?)';
        array_push($params, $like, $like, $like, $like, $like);
    }

    $sql .= ' ORDER BY rating DESC, completed_jobs DESC';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    send_json([
        'ok' => true,
        'timeSlots' => [
            '09:00 AM - 11:00 AM',
            '11:00 AM - 01:00 PM',
            '02:00 PM - 04:00 PM',
            '04:00 PM - 06:00 PM',
        ],
        'contractors' => array_map('format_contractor', $rows),
    ]);
}

// Write operations require ADMIN role
require_role(['admin']);

if ($method === 'POST') {
    $d = read_json_body();
    $name      = clean_text($d['name'] ?? '', 140);
    $lead      = clean_text($d['lead'] ?? '', 120);
    $city      = clean_text($d['city'] ?? '', 60);
    $specialty = clean_text($d['specialty'] ?? '', 100);
    $rateLabel = clean_text($d['rateLabel'] ?? 'PKR 600 – 1,500 / sq.ft.', 80);
    $visitFee  = max(0, (int) ($d['visitFeePkr'] ?? 2500));
    $rating    = min(5.0, max(1.0, (float) ($d['rating'] ?? 4.8)));
    $modes     = isset($d['modes']) && is_array($d['modes']) ? $d['modes'] : ['renovate'];
    $areas     = isset($d['areas']) && is_array($d['areas']) ? $d['areas'] : [$city];
    $tags      = isset($d['tags']) && is_array($d['tags']) ? $d['tags'] : [];
    $bio       = clean_text($d['bio'] ?? 'Verified Taameer construction partner.', 400);

    if ($name === '' || $city === '' || $specialty === '') {
        send_error('Name, city, and specialty are required.', 422);
    }

    $id = 'ctr-' . random_int(200, 999) . '-' . substr(bin2hex(random_bytes(2)), 0, 3);
    $stmt = $pdo->prepare(
        'INSERT INTO contractors
         (id, name, lead_name, city, areas_json, specialty, modes_json, verified, badge, rating, completed_jobs, on_time_rate, visit_fee_pkr, rate_label, experience_years, tags_json, bio)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 0, 95, ?, ?, 5, ?, ?)'
    );
    $stmt->execute([
        $id, $name, $lead ?: 'Lead Engineer', $city,
        json_encode($areas), $specialty, json_encode($modes),
        clean_text($d['badge'] ?? 'Taameer Verified', 80),
        $rating, $visitFee, $rateLabel, json_encode($tags), $bio,
    ]);

    send_json(['ok' => true, 'id' => $id, 'message' => 'Contractor added successfully.'], 201);
}

if ($method === 'PUT') {
    $d = read_json_body();
    $id = clean_text($d['id'] ?? ($_GET['id'] ?? ''), 40);
    if ($id === '') {
        send_error('Contractor ID is required.', 422);
    }

    $stmt = $pdo->prepare('SELECT * FROM contractors WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $existing = $stmt->fetch();
    if (!$existing) {
        send_error('Contractor not found.', 404);
    }

    $name      = clean_text($d['name'] ?? $existing['name'], 140);
    $lead      = clean_text($d['lead'] ?? $existing['lead_name'], 120);
    $city      = clean_text($d['city'] ?? $existing['city'], 60);
    $specialty = clean_text($d['specialty'] ?? $existing['specialty'], 100);
    $visitFee  = max(0, (int) ($d['visitFeePkr'] ?? $existing['visit_fee_pkr']));
    $rating    = min(5.0, max(1.0, (float) ($d['rating'] ?? $existing['rating'])));
    $rateLabel = clean_text($d['rateLabel'] ?? $existing['rate_label'], 80);

    $upd = $pdo->prepare(
        'UPDATE contractors SET name=?, lead_name=?, city=?, specialty=?, visit_fee_pkr=?, rating=?, rate_label=? WHERE id=?'
    );
    $upd->execute([$name, $lead, $city, $specialty, $visitFee, $rating, $rateLabel, $id]);
    send_json(['ok' => true, 'message' => 'Contractor updated successfully.']);
}

if ($method === 'DELETE') {
    $id = clean_text($_GET['id'] ?? (read_json_body()['id'] ?? ''), 40);
    if ($id === '') {
        send_error('Contractor ID is required.', 422);
    }
    $del = $pdo->prepare('DELETE FROM contractors WHERE id = ?');
    $del->execute([$id]);
    if ($del->rowCount() === 0) {
        send_error('Contractor not found.', 404);
    }
    send_json(['ok' => true, 'message' => 'Contractor deleted successfully.']);
}
