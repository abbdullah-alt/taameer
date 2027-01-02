<?php
/**
 * Taameer — Authentication API
 * Endpoints:
 *   POST /api/auth.php?action=register   (Create homeowner/contractor account)
 *   POST /api/auth.php?action=login      (Verify bcrypt password & start session)
 *   POST /api/auth.php?action=logout     (Destroy session)
 *   GET  /api/auth.php?action=me         (Return active authenticated user)
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';

$action = strtolower(trim($_GET['action'] ?? 'me'));

switch ($action) {
    case 'register':
        allow_methods(['POST']);
        $data = read_json_body();

        $fullName = clean_text($data['full_name'] ?? '', 120);
        $email    = strtolower(clean_text($data['email'] ?? '', 160));
        $phone    = clean_text($data['phone'] ?? '', 30);
        $password = (string) ($data['password'] ?? '');
        $role     = strtolower(clean_text($data['role'] ?? 'homeowner', 20));

        // Security: self-registration only allows homeowner or contractor (never admin)
        if (!in_array($role, ['homeowner', 'contractor'], true)) {
            $role = 'homeowner';
        }

        if (mb_strlen($fullName) < 2) {
            send_error('Full name must be at least 2 characters.', 422);
        }
        if (!is_valid_email($email)) {
            send_error('Please enter a valid email address.', 422);
        }
        if (strlen($password) < 6) {
            send_error('Password must be at least 6 characters long.', 422);
        }

        $pdo = Database::getConnection();

        $existsStmt = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
        $existsStmt->execute([$email]);
        if ($existsStmt->fetch()) {
            send_error('An account with this email already exists.', 409);
        }

        $hash = password_hash($password, PASSWORD_BCRYPT);

        $insert = $pdo->prepare(
            'INSERT INTO users (full_name, email, phone, password_hash, role)
             VALUES (?, ?, ?, ?, ?)'
        );
        $insert->execute([$fullName, $email, $phone, $hash, $role]);
        $newId = (int) $pdo->lastInsertId();

        $user = login_user_session([
            'id'            => $newId,
            'full_name'     => $fullName,
            'email'         => $email,
            'phone'         => $phone,
            'role'          => $role,
            'contractor_id' => null,
        ]);

        send_json(['ok' => true, 'user' => $user, 'message' => 'Account created successfully.'], 201);
        break;

    case 'login':
        allow_methods(['POST']);
        $data = read_json_body();

        $email    = strtolower(clean_text($data['email'] ?? '', 160));
        $password = (string) ($data['password'] ?? '');

        if (!is_valid_email($email) || $password === '') {
            send_error('Please enter both email and password.', 422);
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT id, full_name, email, phone, password_hash, role, contractor_id
             FROM users WHERE email = ? LIMIT 1'
        );
        $stmt->execute([$email]);
        $row = $stmt->fetch();

        if (!$row || !password_verify($password, $row['password_hash'])) {
            send_error('Invalid email or password.', 401);
        }

        $user = login_user_session($row);
        send_json(['ok' => true, 'user' => $user, 'message' => 'Logged in successfully.']);
        break;

    case 'logout':
        allow_methods(['POST']);
        logout_user_session();
        send_json(['ok' => true, 'message' => 'Logged out successfully.']);
        break;

    case 'me':
        allow_methods(['GET']);
        $user = current_user();
        send_json(['ok' => true, 'authenticated' => $user !== null, 'user' => $user]);
        break;

    default:
        send_error('Unknown auth action.', 404);
}
