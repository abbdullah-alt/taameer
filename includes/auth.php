<?php
/**
 * Taameer — Session Authentication & Role-Based Access Control (RBAC)
 * Roles: homeowner | contractor | admin
 */

declare(strict_types=1);

require_once __DIR__ . '/response.php';

function start_secure_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.cookie_httponly', '1');
    ini_set('session.cookie_samesite', 'Lax');

    $isHttps = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    session_set_cookie_params([
        'lifetime' => 60 * 60 * 24, // 24 hours
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure'   => $isHttps,
    ]);
    session_start();
}

function current_user(): ?array
{
    start_secure_session();
    return isset($_SESSION['user']) && is_array($_SESSION['user']) ? $_SESSION['user'] : null;
}

function require_auth(): array
{
    $user = current_user();
    if (!$user) {
        send_error('Authentication required. Please log in first.', 401);
    }
    return $user;
}

function require_role(array $allowedRoles): array
{
    $user = require_auth();
    if (!in_array($user['role'] ?? '', $allowedRoles, true)) {
        send_error('Forbidden: you do not have permission to perform this action.', 403);
    }
    return $user;
}

function login_user_session(array $userRow): array
{
    start_secure_session();
    session_regenerate_id(true); // Prevent session fixation

    $safeUser = [
        'id'            => (int) $userRow['id'],
        'full_name'     => $userRow['full_name'],
        'email'         => $userRow['email'],
        'phone'         => $userRow['phone'] ?? '',
        'role'          => $userRow['role'],
        'contractor_id' => $userRow['contractor_id'] ?? null,
    ];
    $_SESSION['user'] = $safeUser;
    return $safeUser;
}

function logout_user_session(): void
{
    start_secure_session();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'],
            $params['domain'],
            $params['secure'],
            $params['httponly']
        );
    }
    session_destroy();
}
