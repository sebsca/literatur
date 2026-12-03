<?php
declare(strict_types=1);
require __DIR__ . '/app/bootstrap.php';
require __DIR__ . '/app/repository.php';
require __DIR__ . '/app/article_view.php';

header('Content-Type: application/json; charset=utf-8');
$loggedIn = isset($_SESSION['user']);
if ($loggedIn && $_SERVER['REQUEST_METHOD'] === 'GET') {
    unset($_SESSION['delete_confirmation'], $_SESSION['project_delete_confirmation']);
}
if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
if (!$loggedIn) {
    http_response_code(401);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    header('Allow: GET');
    exit;
}

$id = signed_id($_GET['id'] ?? null);
if ($id === null) {
    http_response_code(400);
    exit;
}

try {
    $db = db();
    $article = load_article($db, $id, true);
    if (!$article) {
        http_response_code(404);
        exit;
    }
    $journal = $article['JournalID'] === null ? null
        : query($db, 'SELECT * FROM Journale WHERE ID=?', [(int)$article['JournalID']])->fetch();
    ob_start();
    attachment_list($article);
    $article['attachmentHtml'] = ob_get_clean();
    $article['attachmentCount'] = count($article['attachments']);
    unset($article['attachments']);
    $article['journal'] = $journal ? journal_option_data($journal) : null;
    $article['citation'] = citation($article, $journal ? [$journal] : []);
    echo json_encode($article, JSON_THROW_ON_ERROR);
} catch (Throwable $ex) {
    error_log('Literatur article data: ' . $ex->getMessage());
    http_response_code(503);
}
