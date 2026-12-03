<?php
declare(strict_types=1);
require __DIR__ . '/app/bootstrap.php';
require __DIR__ . '/app/repository.php';

header('Content-Type: application/json; charset=utf-8');
$loggedIn = isset($_SESSION['user']);
if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
if (!$loggedIn) {
    http_response_code(401);
    echo '{"error":"Bitte erneut anmelden."}';
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    header('Allow: GET');
    echo '{"error":"Nur GET wird unterstützt."}';
    exit;
}

$search = $_GET['q'] ?? '';
if (!is_string($search) || !mb_check_encoding($search, 'UTF-8') || mb_strlen($search) > 50) {
    http_response_code(400);
    echo '{"error":"Ungültiger Suchbegriff."}';
    exit;
}

try {
    echo json_encode(author_suggestions(db(), trim($search)), JSON_THROW_ON_ERROR);
} catch (Throwable $ex) {
    error_log('Literatur author search: ' . $ex->getMessage());
    http_response_code(503);
    echo '{"error":"Die Autorensuche ist momentan nicht verfügbar."}';
}
